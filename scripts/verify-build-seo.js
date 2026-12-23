/**
 * 빌드 산출물(public/)의 색인 관련 계약을 검사한다. CI의 build job에서 실행한다.
 *
 * 왜 소스가 아니라 public/ 을 읽는가
 *   2026-09-17에 시리즈 페이지 18개와 /series/, /tags/, /search/ 가 전부 canonical을
 *   홈으로 찍고 있었다. Google은 그것을 "이 페이지는 홈의 복제본"으로 읽고 색인에서 빼며,
 *   그 페이지에 걸린 링크도 함께 힘을 잃는다. 홈 HTML에는 최신 10편만 들어가므로
 *   나머지 40편으로 가는 길이 통째로 끊겨 있었다. 2026년 발행 34편이 검색에 한 건도
 *   안 잡힌 원인이다.
 *
 *   그런데 소스에는 <SEO url={...} /> 한 줄뿐이라 눈으로 봐서는 멀쩡했다. 결함은
 *   helmet과 gatsby-ssr를 거쳐 나온 HTML에만 있었다. 실제로 배포되는 것을 검사해야 한다.
 *
 * 왜 셸 grep이 아닌가
 *   처음에는 워크플로우 안에 grep으로 짰다가 두 번 틀렸다.
 *   (1) grep이 한글 섞인 HTML을 바이너리로 판단해 "binary file matches"만 출력하고
 *       매치 내용을 안 준다. 그래서 전 페이지가 "canonical 없음"으로 잡혔다.
 *   (2) HTML에서 &는 &amp;로 이스케이프되는데 파일 경로에는 &로 있다.
 *       시리즈 이름에 &가 들어간 한 건이 영원히 불일치로 남는다.
 *   HTML을 줄 단위 텍스트 도구로 다루면 이런 식으로 샌다.
 */
const fs = require("fs")
const path = require("path")

const { siteUrl } = require("../blog-config")
const {
  tagPath,
  isValidTag,
  groupTags,
  MIN_POSTS_TO_INDEX,
} = require("../tag-path")

const PUBLIC_DIR = path.join(__dirname, "..", "public")

// 페이지가 이보다 적게 나오면 빌드가 제대로 안 된 것이다. 0건 검사하고 "불일치 0건"으로
// 통과하는 길을 막는다. 막는 장치는 막지 않는 쪽으로 고장난다.
const MIN_PAGES = 50
const MIN_SITEMAP_URLS = 50
// 2026-12-23 기준 태그 페이지 203개, 그중 글이 2편 이상이라 색인 대상인 것 54개.
// 태그를 정리해 줄어들 수는 있으니 여유를 두되, 0개나 몇 개로 통과하지는 못하게 한다.
const MIN_TAG_PAGES = 100
const MIN_INDEXED_TAG_PAGES = 20

function decodeEntities(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&#x0*27;/gi, "'")
    .replace(/&amp;/g, "&") // 반드시 마지막. 먼저 풀면 &amp;lt; 같은 이중 인코딩이 깨진다
}

function* walkHtml(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      yield* walkHtml(full)
    } else if (entry.name === "index.html") {
      yield full
    }
  }
}

/** public/ 기준 상대 경로를 사이트 URL로. public/a/b/index.html -> <site>/a/b/ */
function urlOf(file) {
  const rel = path.relative(PUBLIC_DIR, file).split(path.sep).join("/")
  const dir = rel.slice(0, rel.length - "index.html".length)
  return dir === "" ? siteUrl : `${siteUrl}/${dir}`
}

function checkCanonicals() {
  const problems = []
  let checked = 0

  for (const file of walkHtml(PUBLIC_DIR)) {
    const html = fs.readFileSync(file, "utf8")

    // meta refresh 리다이렉트 페이지는 일부러 옮겨갈 주소를 가리킨다
    if (/http-equiv=["']refresh["']/i.test(html)) continue

    checked += 1
    const want = urlOf(file)
    const m = html.match(/rel="canonical"\s+href="([^"]*)"/)

    if (!m) {
      problems.push(`${file}: canonical 태그가 없습니다`)
      continue
    }
    const got = decodeEntities(m[1])
    if (got !== want) {
      problems.push(`${file}: canonical=${got} (기대: ${want})`)
    }
  }
  return { checked, problems }
}

function checkSitemap() {
  const sitemap = path.join(PUBLIC_DIR, "sitemap-0.xml")
  if (!fs.existsSync(sitemap)) {
    return { checked: 0, entries: [], problems: ["sitemap-0.xml 이 없습니다"] }
  }
  const xml = fs.readFileSync(sitemap, "utf8")
  const locs = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m =>
    decodeEntities(m[1])
  )

  const problems = []
  for (const loc of locs) {
    if (!loc.startsWith(siteUrl)) {
      problems.push(`sitemap에 다른 호스트가 있습니다: ${loc}`)
      continue
    }
    // sitemap은 경로를 퍼센트 인코딩해서 싣는다(XML 사이트맵 규약대로다).
    // 파일 경로는 원본 UTF-8이라 그대로 비교하면 한글이 든 주소가 전부 "파일 없음"이
    // 된다. 실제로 시리즈 12개와 한글 슬러그가 그렇게 잡혔다.
    let rel
    try {
      rel = decodeURIComponent(loc.slice(siteUrl.length)).replace(/^\//, "")
    } catch (e) {
      problems.push(`sitemap URL을 해석할 수 없습니다: ${loc}`)
      continue
    }
    const file = path.join(PUBLIC_DIR, rel, "index.html")
    if (!fs.existsSync(file)) {
      problems.push(`sitemap에 있으나 파일이 없습니다: ${loc}`)
    }
  }

  // robots.txt 가 가리키는 sitemap 이 전부 public/ 에 있어야 한다. 2026-12-23 에
  // sitemap.xml 을 onPostBuild 에서 복사해 만들기 시작했다. 그 단계가 빠지면
  // robots.txt 는 404 파일을 가리키고 GSC 에는 또 "가져올 수 없음"만 남는다.
  // 설정이 옛 상태로 돌아가 robots.txt 에서 줄이 빠져도 잡히도록 꼭 있어야 할 것을 적어 둔다.
  const REQUIRED_SITEMAPS = ["/sitemap.xml", "/rss.xml", "/sitemap-index.xml"]
  const siteOrigin = new URL(siteUrl).origin
  const robots = path.join(PUBLIC_DIR, "robots.txt")
  const listedPaths = new Set()
  if (!fs.existsSync(robots)) {
    problems.push("robots.txt 가 없습니다")
  } else {
    const listed = [
      ...fs.readFileSync(robots, "utf8").matchAll(/^Sitemap:\s*(\S+)/gim),
    ].map(m => m[1])
    for (const url of listed) {
      let u
      try {
        u = new URL(url)
      } catch (e) {
        problems.push(`robots.txt 의 sitemap 주소를 해석할 수 없습니다: ${url}`)
        continue
      }
      // startsWith 로 보면 https://leekh8.github.io.example.com 같은 주소가 통과한다.
      if (u.origin !== siteOrigin) {
        problems.push(`robots.txt 의 sitemap 이 다른 호스트입니다: ${url}`)
        continue
      }
      listedPaths.add(u.pathname)
      // 디렉터리가 있으면 existsSync 는 참이라 "/" 같은 주소가 통과한다. 파일인지 본다.
      const file = path.join(PUBLIC_DIR, decodeURIComponent(u.pathname))
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        problems.push(`robots.txt 에 있으나 파일이 없습니다: ${url}`)
      }
    }
  }
  for (const p of REQUIRED_SITEMAPS) {
    if (!listedPaths.has(p)) problems.push(`robots.txt 에 ${p} 가 없습니다`)
  }
  const copy = path.join(PUBLIC_DIR, "sitemap.xml")
  if (!fs.existsSync(copy)) {
    problems.push(
      "sitemap.xml 이 없습니다(gatsby-node.js onPostBuild 복사 단계)"
    )
  } else if (fs.readFileSync(copy, "utf8") !== xml) {
    problems.push("sitemap.xml 이 sitemap-0.xml 과 다릅니다")
  }
  // 태그 페이지 검사가 lastmod 를 맞춰 볼 수 있게 <url> 단위로 loc 와 lastmod 를 넘긴다.
  const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(m => {
    const loc = m[1].match(/<loc>([^<]*)<\/loc>/)
    const mod = m[1].match(/<lastmod>([^<]*)<\/lastmod>/)
    return {
      loc: loc ? decodeEntities(loc[1]) : "",
      // lastmod 는 날짜만 비교한다. 플러그인이 시각을 붙여 내도 앞 10자리는 YYYY-MM-DD 다.
      lastmod: mod ? mod[1].slice(0, 10) : null,
    }
  })
  return { checked: locs.length, entries, problems }
}

// react-dom 18 서버 렌더러가 한글 앞에 NUL을 끼워 넣는다. gatsby-node.js 의 onPostBuild가
// 지우는데, 그 단계가 빠지거나 바뀌면 다시 들어온다. 태그 링크 주소에 들어가면 링크가
// 조용히 안 걸리므로 index.html 만이 아니라 모든 html을 본다.
function* walkAllHtml(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      yield* walkAllHtml(full)
    } else if (entry.name.endsWith(".html")) {
      yield full
    }
  }
}

function checkNulBytes() {
  const problems = []
  let checked = 0
  for (const file of walkAllHtml(PUBLIC_DIR)) {
    checked += 1
    const buf = fs.readFileSync(file)
    let count = 0
    for (let i = buf.indexOf(0); i !== -1; i = buf.indexOf(0, i + 1)) count += 1
    if (count > 0) problems.push(`${file}: NUL 바이트 ${count}개`)
  }
  return { checked, problems }
}

// 사이트 안 링크(href="/...")가 리디렉션이나 404 없이 바로 파일에 닿는지 본다.
// 2026-11-24 GSC 에 "리디렉션이 포함된 페이지"와 "404"가 잡혀 열어 보니 셋이었다.
//   href="/mailto:..."   스킴 앞에 / 가 붙어 사이트 안 주소가 됐다 -> 404
//   href="/about"        GitHub Pages 가 /about/ 로 301 한다 -> 리디렉션
//   (/soar-intro)        글 본문의 링크가 없는 슬러그를 가리켰다 -> 404
// 쿼리(?q=)가 붙은 링크는 robots.txt 가 막고 있어 보지 않는다.
const FILE_EXT = /\.[a-z0-9]{2,5}$/i

function checkInternalLinks() {
  const problems = []
  let checked = 0
  for (const file of walkHtml(PUBLIC_DIR)) {
    const html = fs.readFileSync(file, "utf8")
    if (/http-equiv=["']refresh["']/i.test(html)) continue
    checked += 1
    const seen = new Set()
    for (const m of html.matchAll(/<a\b[^>]*?\shref="(\/[^"]*)"/g)) {
      const raw = decodeEntities(m[1])
      if (raw.startsWith("//") || /[?#]/.test(raw) || seen.has(raw)) continue
      seen.add(raw)
      let p
      try {
        p = decodeURIComponent(raw)
      } catch (e) {
        problems.push(`${file}: 해석할 수 없는 링크 ${raw}`)
        continue
      }
      if (/^\/[a-z][a-z0-9+.-]*:/i.test(p)) {
        problems.push(`${file}: 스킴 앞에 / 가 붙은 링크 ${raw}`)
        continue
      }
      if (FILE_EXT.test(p)) {
        if (!fs.existsSync(path.join(PUBLIC_DIR, p))) {
          problems.push(`${file}: 없는 파일로 가는 링크 ${raw}`)
        }
        continue
      }
      if (!p.endsWith("/")) {
        problems.push(`${file}: 끝에 / 가 없어 리디렉션되는 링크 ${raw}`)
        continue
      }
      const target = path.join(PUBLIC_DIR, p, "index.html")
      if (!fs.existsSync(target)) {
        problems.push(`${file}: 없는 페이지로 가는 링크 ${raw}`)
      }
    }
  }
  return { checked, problems }
}

// 태그 페이지 /tags/{태그}/ 를 본다. 2026-12-23 전까지 이 주소는 전부 404였고 태그
// 링크는 robots.txt 가 막은 /tags/?q= 로만 갔다. 다시 그렇게 돌아가지 않게 한다.
//
// 기대값은 태그 템플릿이 아니라 /tags/ 목록 페이지(src/pages/tags.jsx)의 page-data 에서
// 만든다. 거기에는 모든 글과 태그가 들어 있다. 템플릿 쿼리 결과를 기대값으로 쓰면
// 템플릿이 글을 빠뜨려도(limit 를 잘못 넣는 등) HTML 과 page-data 가 같이 빠져 통과한다.
//   - 태그마다 HTML 과 page-data 가 있고, 경로가 tag-path.js 규칙과 같다
//   - 그 태그의 글이 전부 HTML 에 <a href> 로 있다(PostList 가 10편만 그리던 방식으로
//     돌아가면 여기서 걸린다)
//   - canonical 이 자기 주소다
//   - 글이 MIN_POSTS_TO_INDEX 미만이면 noindex 이고 nofollow 는 아니다
//   - 색인 대상은 sitemap 에 있고 lastmod 가 그 태그 글 중 가장 늦은 날짜다.
//     noindex 페이지는 sitemap 에 없다
//   - 기대값에 없는 태그 디렉터리가 public/tags/ 에 없다
//   - 어느 HTML 에도 /tags/?q= 링크가 남아 있지 않다
function hrefsOf(html) {
  return [...html.matchAll(/<a\b[^>]*?\shref=(?:"([^"]*)"|'([^']*)')/g)].map(
    m => decodeEntities(m[1] !== undefined ? m[1] : m[2])
  )
}

function safeDecode(s) {
  try {
    return decodeURIComponent(s)
  } catch (e) {
    return s
  }
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"))
  } catch (e) {
    return null
  }
}

function checkTagPages(sitemapEntries) {
  const problems = []
  let indexed = 0

  const listJson = readJson(
    path.join(PUBLIC_DIR, "page-data", "tags", "page-data.json")
  )
  const allPosts =
    listJson &&
    listJson.result &&
    listJson.result.data &&
    listJson.result.data.allMarkdownRemark &&
    listJson.result.data.allMarkdownRemark.nodes
  if (!allPosts || allPosts.length === 0) {
    return {
      checked: 0,
      indexed: 0,
      problems: [
        "public/page-data/tags/page-data.json 에서 글 목록을 읽지 못했습니다",
      ],
    }
  }

  const groups = groupTags(
    allPosts,
    ({ frontmatter }) => frontmatter.isoUpdate || frontmatter.isoDate
  )
  const slugsByTag = new Map()
  for (const post of allPosts) {
    for (const tag of (post.frontmatter.tags || []).filter(isValidTag)) {
      const p = tagPath(tag)
      if (!slugsByTag.has(p)) slugsByTag.set(p, new Set())
      slugsByTag.get(p).add(post.fields.slug)
    }
  }

  const sitemapLastmod = new Map(
    sitemapEntries.map(({ loc, lastmod }) => [
      safeDecode(loc.slice(siteUrl.length)),
      lastmod,
    ])
  )

  for (const group of groups) {
    const pagePath = group.path
    const html = path.join(PUBLIC_DIR, pagePath, "index.html")
    if (!fs.existsSync(html)) {
      problems.push(`${pagePath}: 태그 페이지 HTML 이 없습니다`)
      continue
    }
    const text = fs.readFileSync(html, "utf8")

    // Gatsby 는 page-data 를 public/page-data/{경로}/page-data.json 에 쓴다.
    // 이게 없으면 사이트 안에서 눌러 들어갈 때(클라이언트 이동) 페이지가 안 열린다.
    const data = readJson(
      path.join(PUBLIC_DIR, "page-data", pagePath, "page-data.json")
    )
    const ctx = data && data.result && data.result.pageContext
    if (!ctx) {
      problems.push(`${pagePath}: page-data.json 이 없거나 읽을 수 없습니다`)
    } else if (data.path !== pagePath || ctx.tagPagePath !== pagePath) {
      problems.push(
        `${pagePath}: page-data 경로가 다릅니다(path=${data.path}, tagPagePath=${ctx.tagPagePath})`
      )
    }

    const hrefs = new Set(hrefsOf(text).map(safeDecode))
    for (const slug of slugsByTag.get(pagePath) || []) {
      if (!hrefs.has(slug)) {
        problems.push(`${pagePath}: 글 링크가 HTML 에 없습니다 ${slug}`)
      }
    }

    const m = text.match(/rel="canonical"\s+href="([^"]*)"/)
    const got = m ? decodeEntities(m[1]) : "(없음)"
    const want = `${siteUrl}${pagePath}`
    if (got !== want) {
      problems.push(`${pagePath}: canonical=${got} (기대: ${want})`)
    }

    // content 를 쉼표로 나눠 낱말로 본다. 순서나 공백이 달라도 같은 뜻이면 같게 읽는다.
    const robotsTokens = new Set()
    for (const meta of text.matchAll(/<meta\b[^>]*>/gi)) {
      if (!/\sname=["']robots["']/i.test(meta[0])) continue
      const c = meta[0].match(/\scontent=["']([^"']*)["']/i)
      if (!c) continue
      c[1]
        .split(",")
        .map(t => t.trim().toLowerCase())
        .forEach(t => robotsTokens.add(t))
    }
    const hasNoindex = robotsTokens.has("noindex") || robotsTokens.has("none")
    const shouldNoindex = group.postCount < MIN_POSTS_TO_INDEX
    if (hasNoindex !== shouldNoindex) {
      problems.push(
        `${pagePath}: 글 ${group.postCount}편인데 noindex=${hasNoindex} 입니다(기준 ${MIN_POSTS_TO_INDEX}편)`
      )
    }
    if (robotsTokens.has("nofollow") || robotsTokens.has("none")) {
      problems.push(
        `${pagePath}: nofollow 입니다. 글로 가는 링크는 따라가게 둬야 합니다`
      )
    }

    const inSitemap = sitemapLastmod.has(pagePath)
    if (hasNoindex && inSitemap) {
      problems.push(`${pagePath}: noindex 인데 sitemap 에 있습니다`)
    }
    if (!hasNoindex) {
      indexed += 1
      if (!inSitemap) {
        problems.push(`${pagePath}: 색인 대상인데 sitemap 에 없습니다`)
      } else if (sitemapLastmod.get(pagePath) !== group.lastmod) {
        problems.push(
          `${pagePath}: sitemap lastmod=${sitemapLastmod.get(
            pagePath
          )} (기대: ${group.lastmod})`
        )
      }
    }
  }

  // 기대값에 없는 태그 디렉터리. 주소 규칙이 한쪽만 바뀌면 여기서 드러난다.
  const expected = new Set(groups.map(g => g.path))
  const tagsDir = path.join(PUBLIC_DIR, "tags")
  if (fs.existsSync(tagsDir)) {
    for (const entry of fs.readdirSync(tagsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const p = `/tags/${entry.name}/`
      if (!expected.has(p))
        problems.push(`${p}: 어느 글의 태그에도 없는 태그 페이지입니다`)
    }
  }

  // 예전 태그 링크. 절대 주소, 작은따옴표, 다른 파라미터가 앞에 붙은 경우도 URL 로 풀어서 본다.
  const siteOrigin = new URL(siteUrl).origin
  for (const file of walkAllHtml(PUBLIC_DIR)) {
    const text = fs.readFileSync(file, "utf8")
    for (const href of hrefsOf(text)) {
      let u
      try {
        u = new URL(href, siteUrl)
      } catch (e) {
        continue
      }
      if (
        u.origin === siteOrigin &&
        (u.pathname === "/tags" || u.pathname === "/tags/") &&
        u.searchParams.has("q")
      ) {
        problems.push(`${file}: /tags/?q= 링크가 남아 있습니다 ${href}`)
        break
      }
    }
  }
  return { checked: groups.length, indexed, problems }
}

function report(name, { checked, problems }, min) {
  console.log(`\n== ${name}: ${checked}건 검사, 문제 ${problems.length}건`)
  for (const p of problems) console.log(`::error::${p}`)
  if (checked < min) {
    console.log(
      `::error::검사 대상이 ${checked}건뿐입니다(최소 ${min}). 빌드가 제대로 안 됐거나 경로 규칙이 바뀌었습니다`
    )
    return false
  }
  return problems.length === 0
}

const canonical = checkCanonicals()
const sitemap = checkSitemap()
const nul = checkNulBytes()
const links = checkInternalLinks()
const tagPages = checkTagPages(sitemap.entries)

// 두 검사를 모두 돌린 뒤에 판정한다. && 로 묶으면 앞이 실패할 때 뒤가 실행되지 않아
// 한 번에 하나씩만 보게 되고, 고치고 밀어 넣는 왕복이 그만큼 늘어난다.
const canonicalOk = report("canonical 자기참조", canonical, MIN_PAGES)
const sitemapOk = report("sitemap 실재 여부", sitemap, MIN_SITEMAP_URLS)
const nulOk = report("html NUL 바이트", nul, MIN_PAGES)
const linksOk = report("사이트 안 링크", links, MIN_PAGES)
const tagPagesOk = report("태그 페이지", tagPages, MIN_TAG_PAGES)
console.log(`   색인 대상 태그 페이지 ${tagPages.indexed}개`)
const indexedTagsOk = tagPages.indexed >= MIN_INDEXED_TAG_PAGES
if (!indexedTagsOk) {
  console.log(
    `::error::색인 대상 태그 페이지가 ${tagPages.indexed}개뿐입니다(최소 ${MIN_INDEXED_TAG_PAGES})`
  )
}
const ok =
  canonicalOk && sitemapOk && nulOk && linksOk && tagPagesOk && indexedTagsOk

process.exit(ok ? 0 : 1)
