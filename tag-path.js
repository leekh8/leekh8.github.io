/**
 * 태그 이름 -> 태그 페이지 주소.
 *
 * gatsby-node.js(페이지 생성), gatsby-config.js(sitemap lastmod), 태그 링크를 그리는
 * 컴포넌트가 모두 이 함수 하나를 쓴다. 규칙이 두 군데로 갈리면 링크는 있는데 페이지가
 * 없는 404가 생긴다(시리즈 경로를 템플릿에서 다시 조립하다 생긴 canonical 문제와 같은 경우다).
 *
 * 규칙
 *   - 소문자로 바꾼다. 글마다 npm, NPM 처럼 대소문자만 다르게 적은 태그가 있어
 *     페이지가 둘로 갈리지 않게 한 페이지로 모은다.
 *   - 글자(한글 포함)와 숫자만 남기고 나머지(공백, /, . 등)는 - 하나로 바꾼다.
 *     CI/CD, TCP/IP 의 / 를 그대로 두면 디렉터리가 한 단계 더 생긴다.
 *   - + 와 # 은 지우면 C++ 와 C 가 같은 주소가 되므로 plus, sharp 로 바꾼다.
 *   - 주소에는 원래 글자(한글)를 그대로 둔다. 퍼센트 인코딩은 sitemap 플러그인이
 *     싣는 단계에서 하고, public/ 의 디렉터리 이름은 원래 글자다.
 *     scripts/verify-build-seo.js 가 둘을 디코딩해서 맞춰 본다.
 */
const tagSlug = tag => {
  const slug = String(tag)
    .normalize("NFC")
    .toLowerCase()
    .replace(/\+/g, "-plus-")
    .replace(/#/g, "-sharp-")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
  if (slug) return slug
  // 기호만으로 된 태그는 위 규칙으로 빈 문자열이 된다. 그대로 두면 /tags// 가 되어
  // 태그 목록 페이지와 겹친다. 글자 코드로 만든 이름을 쓴다.
  return Array.from(String(tag))
    .map(ch => ch.codePointAt(0).toString(16))
    .join("-")
}

const tagPath = tag => `/tags/${tagSlug(tag)}/`

// 빈 태그는 주소가 /tags// 가 되어 태그 목록 페이지와 겹친다. 어디서든 건너뛴다.
const isValidTag = tag => typeof tag === "string" && tag.trim() !== ""

// 글 목록에서 태그 페이지 단위로 묶는다. 페이지 생성(gatsby-node.js), sitemap
// (gatsby-config.js), 태그 목록(/tags/, 홈 사이드바)이 같은 묶음을 써야 목록의 글 수와
// 태그 페이지의 글 수가 맞는다. GraphQL group 은 표기별로 세서 npm, NPM 이 따로 나온다.
//
// 글 하나에 같은 주소로 가는 태그가 둘 있어도 한 번만 센다.
// 반환: [{ path, name, names, postCount, lastmod }]. name 은 가장 많이 쓴 표기.
// lastmod 는 getDate(post) 가 주어질 때만 채운다(그 태그 글 중 가장 늦은 값).
const groupTags = (posts, getDate) => {
  const groups = new Map()
  posts.forEach(post => {
    const tags = (post.frontmatter && post.frontmatter.tags) || []
    const seen = new Set()
    tags.filter(isValidTag).forEach(tag => {
      const path = tagPath(tag)
      if (seen.has(path)) return
      seen.add(path)
      if (!groups.has(path)) {
        groups.set(path, {
          path,
          counts: new Map(),
          postCount: 0,
          lastmod: null,
        })
      }
      const g = groups.get(path)
      g.counts.set(tag, (g.counts.get(tag) || 0) + 1)
      g.postCount += 1
      const d = getDate ? getDate(post) : null
      if (d && (!g.lastmod || d > g.lastmod)) g.lastmod = d
    })
  })
  return [...groups.values()].map(({ path, counts, postCount, lastmod }) => {
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1])
    return {
      path,
      name: sorted[0][0],
      names: sorted.map(([n]) => n),
      postCount,
      lastmod,
    }
  })
}

// 한 주소로 모인 표기들이 대소문자만 다른지 본다. CI/CD 와 CI CD, C++ 와 C Plus Plus
// 처럼 기호 때문에 겹친 것은 같은 태그라고 단정할 수 없다. 그런 경우 gatsby-node.js 가
// 빌드를 멈추고 글의 태그를 하나로 고치게 한다.
const onlyCaseDiffers = names =>
  new Set(names.map(n => n.normalize("NFC").toLowerCase())).size === 1

// 글 하나만 달린 태그 페이지는 그 글 하나로 가는 링크 말고 내용이 없다.
// 이런 페이지가 150개 넘게 sitemap 에 실리면 URL 82개 규모의 사이트에서 크롤이
// 내용 없는 페이지로 몰린다. 그래서 글이 이 수 미만인 태그 페이지는 만들되
// noindex, follow 로 두고 sitemap 에서 뺀다(링크는 계속 따라가게 한다).
const MIN_POSTS_TO_INDEX = 2

module.exports = {
  tagSlug,
  tagPath,
  isValidTag,
  groupTags,
  onlyCaseDiffers,
  MIN_POSTS_TO_INDEX,
}
