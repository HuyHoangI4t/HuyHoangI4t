// Reads public GitHub data and saves it to profile/data/github.json.
// - With GITHUB_TOKEN: uses the GitHub GraphQL API (recommended, exact all-time counts).
// - Without GITHUB_TOKEN: uses GitHub's public REST API and public contribution graph
//   so local renders still show real data instead of sample data.
// Usage: GITHUB_TOKEN=... node profile/fetch.mjs   (or just: node profile/fetch.mjs)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;
const login = config.username;
const UA = `${login}-profile-cards`;
const now = new Date();

async function fetchWithGraphQL() {
  async function gql(query, variables = {}) {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': UA,
      },
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
    const json = await res.json();
    if (json.errors) throw new Error(`GitHub API: ${JSON.stringify(json.errors)}`);
    return json.data;
  }

  const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

  const base = await gql(
    `query($login: String!) {
      user(login: $login) {
        login name createdAt
        followers { totalCount }
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks { contributionDays { date contributionCount contributionLevel } }
          }
        }
      }
    }`,
    { login },
  );
  if (!base.user) throw new Error(`User ${login} not found`);
  const user = base.user;
  const calendar = user.contributionsCollection.contributionCalendar;
  const days = calendar.weeks
    .flatMap((w) => w.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount, level: LEVELS[d.contributionLevel] ?? 0 }));

  const repos = [];
  let cursor = null;
  let repoCount = 0;
  do {
    const page = await gql(
      `query($login: String!, $cursor: String) {
        user(login: $login) {
          repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, privacy: PUBLIC,
                       orderBy: { field: PUSHED_AT, direction: DESC }) {
            totalCount
            pageInfo { hasNextPage endCursor }
            nodes {
              name url description isFork stargazerCount forkCount
              primaryLanguage { name color }
              languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
                edges { size node { name color } }
              }
            }
          }
        }
      }`,
      { login, cursor },
    );
    const r = page.user.repositories;
    repoCount = r.totalCount;
    repos.push(...r.nodes);
    cursor = r.pageInfo.hasNextPage ? r.pageInfo.endCursor : null;
  } while (cursor);

  const startYear = new Date(user.createdAt).getUTCFullYear();
  const years = [];
  for (let y = startYear; y <= now.getUTCFullYear(); y++) years.push(y);
  const fields = years
    .map((y) => {
      const from = `${y}-01-01T00:00:00Z`;
      const to = y === now.getUTCFullYear() ? now.toISOString() : `${y}-12-31T23:59:59Z`;
      return `y${y}: contributionsCollection(from: "${from}", to: "${to}") {
        totalCommitContributions totalPullRequestContributions totalIssueContributions
      }`;
    })
    .join('\n');
  const totalsData = await gql(`query($login: String!) { user(login: $login) { ${fields} } }`, { login });
  let commits = 0, prs = 0, issues = 0;
  for (const y of years) {
    const c = totalsData.user[`y${y}`];
    commits += c.totalCommitContributions;
    prs += c.totalPullRequestContributions;
    issues += c.totalIssueContributions;
  }

  const langMap = new Map();
  for (const repo of repos) {
    if (repo.isFork) continue;
    for (const e of repo.languages.edges) {
      const cur = langMap.get(e.node.name) || { name: e.node.name, color: e.node.color, size: 0 };
      cur.size += e.size;
      langMap.set(e.node.name, cur);
    }
  }
  const languages = [...langMap.values()].sort((a, b) => b.size - a.size);

  return {
    source: 'graphql',
    fetchedAt: now.toISOString(),
    user: { login: user.login, name: user.name, createdAt: user.createdAt },
    totals: {
      commits,
      pullRequests: prs,
      issues,
      stars: repos.reduce((s, r) => s + r.stargazerCount, 0),
      repos: repoCount,
      followers: user.followers.totalCount,
    },
    calendar: { total: calendar.totalContributions, days },
    languages,
    repos: repos.map((r) => ({
      name: r.name,
      url: r.url,
      description: r.description,
      fork: r.isFork,
      stars: r.stargazerCount,
      forks: r.forkCount ?? 0,
      language: r.primaryLanguage?.name ?? null,
    })),
  };
}

async function fetchPublicFallback() {
  const getJson = async (url) => {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(`REST ${res.status} for ${url}`);
    return res.json();
  };

  const user = await getJson(`https://api.github.com/users/${login}`);
  const repos = await getJson(`https://api.github.com/users/${login}/repos?per_page=100&type=owner&sort=pushed`);

  // Real language byte sizes from non-fork repos
  const langMap = new Map();
  for (const r of repos) {
    if (r.fork) continue;
    try {
      const langs = await getJson(`https://api.github.com/repos/${login}/${r.name}/languages`);
      for (const [name, size] of Object.entries(langs)) {
        const cur = langMap.get(name) || { name, size: 0 };
        cur.size += size;
        langMap.set(name, cur);
      }
    } catch {
      // skip individual repo language errors
    }
  }
  const languages = [...langMap.values()].sort((a, b) => b.size - a.size);

  // Public PR & issue counts via Search API
  let prs = 0, issues = 0;
  try {
    const prRes = await getJson(`https://api.github.com/search/issues?q=author:${encodeURIComponent(login)}+type:pr`);
    prs = prRes.total_count ?? 0;
  } catch {}
  try {
    const issRes = await getJson(`https://api.github.com/search/issues?q=author:${encodeURIComponent(login)}+type:issue`);
    issues = issRes.total_count ?? 0;
  } catch {}

  // Public contribution calendar (last year)
  const cRes = await fetch(`https://github.com/users/${login}/contributions`, { headers: { 'User-Agent': UA } });
  const cHtml = cRes.ok ? await cRes.text() : '';
  const totalMatch = /([\d,]+)\s+contributions?\s+in the last year/i.exec(cHtml);
  const totalYear = totalMatch ? parseInt(totalMatch[1].replace(/,/g, ''), 10) : 0;

  // Map tooltip counts by cell id (e.g. "contribution-day-component-0-0")
  const tooltipCounts = new Map();
  for (const m of cHtml.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/g)) {
    const txt = m[2].trim();
    const num = /^No /i.test(txt) ? 0 : parseInt((/^(\d+)/.exec(txt)?.[1] ?? '0'), 10);
    tooltipCounts.set(m[1], num);
  }
  const days = [];
  for (const m of cHtml.matchAll(/<td([^>]*data-date="([^"]+)"[^>]*)>/g)) {
    const attrs = m[1];
    const date = m[2];
    const level = parseInt((/data-level="(\d+)"/.exec(attrs)?.[1] ?? '0'), 10);
    const id = /id="([^"]+)"/.exec(attrs)?.[1];
    const count = id && tooltipCounts.has(id) ? tooltipCounts.get(id) : level > 0 ? level : 0;
    days.push({ date, count, level });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  const sumDays = days.reduce((s, d) => s + d.count, 0);

  return {
    source: 'public-rest',
    fetchedAt: now.toISOString(),
    user: { login: user.login, name: user.name, createdAt: user.created_at },
    totals: {
      commits: totalYear || sumDays,
      pullRequests: prs,
      issues,
      stars: repos.reduce((s, r) => s + (r.stargazers_count ?? 0), 0),
      repos: user.public_repos ?? repos.length,
      followers: user.followers ?? 0,
    },
    calendar: { total: totalYear || sumDays, days },
    languages,
    repos: repos.map((r) => ({
      name: r.name,
      url: r.html_url,
      description: r.description,
      fork: !!r.fork,
      stars: r.stargazers_count ?? 0,
      forks: r.forks_count ?? 0,
      language: r.language ?? null,
    })),
  };
}

let out;
if (token) {
  out = await fetchWithGraphQL();
} else {
  console.log('fetch: GITHUB_TOKEN is not set — fetching real public data via GitHub REST API instead.');
  try {
    out = await fetchPublicFallback();
  } catch (e) {
    console.log(`fetch: public fallback failed (${e.message}), keeping existing/sample data.`);
    process.exit(0);
  }
}

await mkdir(join(here, 'data'), { recursive: true });
await writeFile(join(here, 'data', 'github.json'), JSON.stringify(out, null, 2) + '\n');
console.log(
  `fetch: saved profile/data/github.json [${out.source}] (${out.calendar.days.length} days, ${out.repos.length} repos, ` +
    `${out.totals.commits} contributions/commits, ${out.totals.pullRequests} PRs, ${out.totals.issues} issues, ` +
    `${out.totals.stars} stars).`,
);
