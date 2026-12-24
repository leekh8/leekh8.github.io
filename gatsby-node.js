const fs = require("fs")
const path = require("path")
const { createFilePath } = require(`gatsby-source-filesystem`)
const _ = require("lodash")
const { LEGACY_REDIRECTS } = require("./legacy-redirects")
const { groupTags, onlyCaseDiffers, MIN_POSTS_TO_INDEX } = require("./tag-path")

exports.createPages = async ({ graphql, actions, reporter }) => {
  const { createPage, createRedirect } = actions

  const postTemplate = require.resolve(`./src/templates/Post.jsx`)
  const redirectTemplate = require.resolve(`./src/templates/Redirect.jsx`)

  const seriesTemplate = require.resolve(`./src/templates/Series.jsx`)
  const tagTemplate = require.resolve(`./src/templates/Tag.jsx`)

  const result = await graphql(`
    {
      postsRemark: allMarkdownRemark(sort: { frontmatter: { date: ASC } }) {
        nodes {
          id
          fields {
            slug
          }
          frontmatter {
            title
            series
            tags
          }
        }
      }
    }
  `)

  if (result.errors) {
    reporter.panicOnBuild(
      `There was an error loading your blog posts`,
      result.errors
    )
    return
  }

  const posts = result.data.postsRemark.nodes

  // 구 URL은 meta refresh 페이지다. 통합 전까지는 검색 결과에 그대로 노출되므로
  // 제목을 대상 글 제목으로 채운다. "페이지 이동 중..."이 걸리면 순위가 높아도 눌리지 않는다.
  const slugToTitle = {}
  posts.forEach(post => {
    slugToTitle[post.fields.slug] = post.frontmatter.title
  })

  LEGACY_REDIRECTS.forEach(({ from, to }) => {
    createRedirect({
      fromPath: from,
      toPath: to,
      isPermanent: true,
      force: true,
    })
    createPage({
      path: from,
      component: redirectTemplate,
      context: { to, title: slugToTitle[to] || null },
    })
  })

  const series = _.reduce(
    posts,
    (acc, cur) => {
      const seriesName = cur.frontmatter.series
      if (seriesName && !_.includes(acc, seriesName))
        return [...acc, seriesName]
      return acc
    },
    []
  )

  if (posts.length > 0) {
    posts.forEach((post, index) => {
      const previousPostId = index === 0 ? null : posts[index - 1].id
      const nextPostId = index === posts.length - 1 ? null : posts[index + 1].id

      createPage({
        path: post.fields.slug,
        component: postTemplate,
        context: {
          id: post.id,
          series: post.frontmatter.series,
          previousPostId,
          nextPostId,
        },
      })
    })
  }

  if (series.length > 0) {
    series.forEach(singleSeries => {
      const path = `/series/${_.replace(singleSeries, /\s/g, "-")}`
      createPage({
        path,
        component: seriesTemplate,
        context: {
          series: singleSeries,
          // 템플릿이 canonical을 자기 주소로 찍으려면 경로를 알아야 한다.
          // 여기서 만든 값을 그대로 넘긴다. 템플릿이 다시 조립하면 규칙이 두 군데가 되고
          // 한쪽만 바뀌는 순간 canonical이 존재하지 않는 주소를 가리키게 된다.
          seriesPath: path,
        },
      })
    })
  }

  // 태그 페이지 /tags/{태그}/ 를 서버에서 그린다.
  //
  // 2026-12-23 전까지 태그 링크는 전부 /tags/?q=태그 였고, 걸러내기는 브라우저에서 했다.
  // robots.txt 가 /*?q= 를 막고 있어서(gatsby-config.js) 크롤러가 태그를 통해 글에
  // 닿을 길이 없었다. /tags/React/ 같은 주소는 404였다.
  //
  // 주소 규칙은 tag-path.js 한 곳에 있다. 대소문자만 다른 태그(npm, NPM)는 한
  // 페이지로 모으고, 템플릿은 원래 표기 전부(tagNames)로 글을 찾는다.
  const tagGroups = groupTags(posts)
  const collided = tagGroups.filter(g => !onlyCaseDiffers(g.names))
  if (collided.length > 0) {
    // 대소문자 말고 기호 때문에 같은 주소가 된 태그다(CI/CD 와 CI CD 등).
    // 같은 태그인지 다른 태그인지 코드가 판단할 수 없으니 글의 태그를 하나로 고친다.
    reporter.panicOnBuild(
      collided
        .map(g => `태그 ${g.names.join(", ")} 가 같은 주소 ${g.path} 가 됩니다`)
        .join("\n") + "\n글의 태그 표기를 하나로 맞추십시오"
    )
    return
  }

  // 띄어쓰기나 기호만 다른 표기(보안자동화, 보안 자동화)는 주소가 /tags/보안자동화/ 와
  // /tags/보안-자동화/ 로 갈려서 위 검사에 걸리지 않고 태그 페이지가 둘이 된다.
  // 2026-12-24 에 실제로 3편과 1편으로 나뉘어 있었다. 주소에서 - 를 뺀 값이 같으면 멈춘다.
  const byLooseKey = new Map()
  tagGroups.forEach(g => {
    const key = g.path.replace(/-/g, "")
    byLooseKey.set(key, [...(byLooseKey.get(key) || []), g])
  })
  const split = [...byLooseKey.values()].filter(gs => gs.length > 1)
  if (split.length > 0) {
    reporter.panicOnBuild(
      split
        .map(
          gs =>
            `태그 ${gs.flatMap(g => g.names).join(", ")} 가 다른 주소 ${gs
              .map(g => g.path)
              .join(", ")} 로 갈립니다`
        )
        .join("\n") + "\n글의 태그 표기를 하나로 맞추십시오"
    )
    return
  }

  let indexed = 0
  tagGroups.forEach(({ path: tagPagePath, name, names, postCount }) => {
    if (names.length > 1) {
      reporter.warn(
        `태그 ${names.join(", ")} 를 한 페이지(${tagPagePath})로 모았습니다`
      )
    }
    const noindex = postCount < MIN_POSTS_TO_INDEX
    if (!noindex) indexed += 1
    createPage({
      path: tagPagePath,
      component: tagTemplate,
      context: {
        // 표기가 여럿이면 가장 많이 쓴 표기를 제목으로 쓴다.
        tag: name,
        tagNames: names,
        // 시리즈와 같은 이유로 경로를 만든 값 그대로 넘긴다.
        tagPagePath,
        noindex,
      },
    })
  })
  reporter.info(
    `태그 페이지 ${tagGroups.length}개 생성 (색인 대상 ${indexed}개, 글 ${MIN_POSTS_TO_INDEX}편 미만은 noindex)`
  )
}

exports.onCreateNode = ({ node, actions, getNode, loadNodeContent }) => {
  const { createNodeField } = actions

  if (node.internal.type === `MarkdownRemark`) {
    const slug = createFilePath({ node, getNode })
    const newSlug = `/${slug.split("/").reverse()[1]}/`

    createNodeField({
      node,
      name: `slug`,
      value: newSlug,
    })

    loadNodeContent(node).then(content => {
      const wordCount = content.split(/\s+/g).length
      const readingTime = Math.ceil(wordCount / 200)

      createNodeField({ node, name: "timeToRead", value: readingTime })

      if (!node.frontmatter.tags) {
        createNodeField({ node, name: "tags", value: [] })
      }
    })
  }
}

exports.createSchemaCustomization = ({ actions }) => {
  const { createTypes } = actions
  const typeDefs = `
  type MarkdownRemark implements Node {
    frontmatter: Frontmatter!
  }
  type Frontmatter {
    title: String!
    description: String
    tags: [String!]!
    series: String
  }
  `
  createTypes(typeDefs)
}

// react-dom 18.3.1 서버 렌더러가 HTML에 NUL 바이트를 끼워 넣는다. 지운다.
//
// 렌더러는 2048바이트 버퍼에 UTF-8을 채워 내보낸다. 3바이트 한글이 남은 1~2바이트
// 칸에 안 들어가면 버퍼를 비우는데, 채운 만큼(subarray(0, writtenBytes))이 아니라
// 버퍼 전체를 내보낸다. 남은 칸이 0으로 찬 채 나가고, 한글은 다음 버퍼에 온전히
// 들어간다(react-dom-server.node 의 writeStringChunk). development, production
// 빌드 모두 같고 18.3.1이 18의 마지막 판이다. 수정(facebook/react#26228)은 19에만
// 있다. Gatsby는 5.16.0부터 React 19를 받지만 react-redux 8, react-spring 9,
// utterances-react-component 1.0이 18까지만 받아서 아직 못 올린다. 올리면 이 단계를 뺀다.
//
// 실측(2026-10-13): 배포본 html 99개 중 29개에 NUL 57개. 11개는 태그 링크 주소
// 안에 있어서 `/tags/?q=<NUL>보안 헤더` 처럼 눌러도 태그가 안 걸렸다.
//
// 덧붙은 것은 패딩 0뿐이고 글자는 빠지지 않으므로, 0x00을 지우면 원래 나왔어야 할
// 출력과 바이트 단위로 같다. UTF-8에서 0x00은 U+0000 말고는 나오지 않고, HTML에서
// U+0000은 쓸 일이 없다. scripts/verify-build-seo.js 가 CI에서 0건인지 다시 본다.
function stripNulBytes(dir) {
  let files = 0
  let bytes = 0
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      const sub = stripNulBytes(full)
      files += sub.files
      bytes += sub.bytes
    } else if (entry.name.endsWith(".html")) {
      const buf = fs.readFileSync(full)
      if (!buf.includes(0)) continue
      const clean = buf.filter(b => b !== 0)
      fs.writeFileSync(full, clean)
      files += 1
      bytes += buf.length - clean.length
    }
  }
  return { files, bytes }
}

exports.onPostBuild = ({ reporter }) => {
  const { files, bytes } = stripNulBytes(path.join(__dirname, "public"))
  reporter.info(`NUL 바이트 제거: html ${files}개에서 ${bytes}바이트`)

  // sitemap-0.xml 을 sitemap.xml 로 복사한다(이유는 gatsby-config.js 의 robots 설정).
  // 사이트 gatsby-node 의 onPostBuild 는 플러그인 것보다 뒤에 돌아서 이때는
  // gatsby-plugin-sitemap 이 sitemap-0.xml 을 이미 써 둔 상태다. 없으면 빌드를 멈춘다.
  // 조용히 넘어가면 robots.txt 가 404 파일을 가리킨다.
  const src = path.join(__dirname, "public", "sitemap-0.xml")
  if (!fs.existsSync(src)) {
    reporter.panicOnBuild(
      "sitemap-0.xml 이 없어 sitemap.xml 을 만들 수 없습니다"
    )
    return
  }
  fs.copyFileSync(src, path.join(__dirname, "public", "sitemap.xml"))
  reporter.info("sitemap.xml 생성 (sitemap-0.xml 복사)")
}
