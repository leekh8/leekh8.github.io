import React from "react"
import { graphql, Link } from "gatsby"

import styled from "styled-components"

import Layout from "components/Layout"
import SEO from "components/SEO"
import PostList from "components/PostList"
import Divider from "components/Divider"

import { title as siteTitle, siteUrl } from "../../blog-config"

const Header = styled.div`
  @media (max-width: 768px) {
    padding: 0px 15px;
  }
`

const Title = styled.h1`
  margin-bottom: 15px;
  line-height: 1.2;
  font-size: var(--fs-4xl);
  font-weight: bold;
  color: ${props => props.theme.colors.text};
  word-break: break-all;
`

const Subtitle = styled.p`
  display: inline-block;
  padding: 2px 3px;
  margin-top: 32px;
  margin-bottom: 8px;
  font-size: var(--fs-2xl);
  font-weight: bold;
  background-color: ${props => props.theme.colors.text};
  color: ${props => props.theme.colors.bodyBackground};
  letter-spacing: -1px;
`

const TagInform = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-lg);
  color: ${props => props.theme.colors.text};

  & > a {
    color: ${props => props.theme.colors.tertiaryText};
  }
`

// 검색 결과에 나가는 설명이다. 태그 페이지마다 같은 문장이면 중복 설명으로 묶이므로
// 최근 글 제목을 붙여 페이지마다 다르게 만든다. 160자 안쪽으로 자른다.
const buildDescription = (tag, posts) => {
  const head = `${tag} 태그가 붙은 글 ${posts.length}편입니다.`
  const titles = posts.map(p => p.frontmatter.title)
  let text = head
  for (const t of titles) {
    const next = text === head ? `${head} ${t}` : `${text}, ${t}`
    if (next.length > 160) break
    text = next
  }
  return text
}

const Tag = ({ pageContext, data }) => {
  const { tag, tagPagePath, noindex } = pageContext
  const posts = data.posts.nodes

  return (
    <Layout>
      <SEO
        title={`${tag} 태그 글 ${posts.length}편 - ${siteTitle}`}
        description={buildDescription(tag, posts)}
        url={`${siteUrl}${tagPagePath}`}
        noindex={noindex}
        type="CollectionPage"
      />

      <Header>
        <Subtitle> TAG </Subtitle>
        <Title> #{tag} </Title>

        <TagInform>
          <span>{posts.length} Posts</span>
          <span aria-hidden="true">|</span>
          <Link to="/tags/">전체 태그 보기</Link>
        </TagInform>

        <Divider />
      </Header>

      {/* 글 목록은 서버에서 전부 그린다. PostList 기본값은 10편만 그리고 나머지는
          스크롤할 때 붙이는데, 그러면 11번째 글부터는 HTML 에 링크가 없어 크롤러가 못 본다. */}
      <PostList postList={posts} showAll />
    </Layout>
  )
}

export default Tag

export const pageQuery = graphql`
  query BlogPostsByTag($tagNames: [String!]) {
    posts: allMarkdownRemark(
      sort: { frontmatter: { date: DESC } }
      filter: { frontmatter: { tags: { in: $tagNames } } }
    ) {
      nodes {
        excerpt(pruneLength: 200, truncate: true)
        fields {
          slug
          timeToRead
        }
        frontmatter {
          date(formatString: "MMMM DD, YYYY")
          update(formatString: "MMM DD, YYYY")
          title
          description
          tags
        }
      }
    }
  }
`
