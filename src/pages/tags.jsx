import React, { useState, useEffect } from "react"
import _ from "lodash"
import styled from "styled-components"
import SEO from "components/SEO"
import filter from "lodash/filter"

import { graphql, navigate } from "gatsby"

import queryString from "query-string"

import Layout from "components/Layout"
import Title from "components/Title"
import TagList from "components/TagList"
import PostList from "components/PostList"
import VerticleSpace from "components/VerticalSpace"

import { title, siteUrl } from "../../blog-config"
import { tagSlug, tagPath, groupTags } from "../../tag-path"

const TagListWrapper = styled.div`
  margin-top: 20px;

  @media (max-width: 768px) {
    padding: 0 15px;
  }
`

const TagsPage = ({ data }) => {
  const posts = data.allMarkdownRemark.nodes
  // 태그 페이지와 같은 묶음(tag-path.js groupTags)으로 센다. GraphQL group 은 표기별로
  // 세서 npm, NPM 이 따로 나오고 둘 다 같은 페이지로 가는데 글 수가 서로 달랐다.
  const tags = _.sortBy(
    groupTags(posts).map(g => ({
      fieldValue: g.name,
      totalCount: g.postCount,
    })),
    ["totalCount"]
  ).reverse()

  const [selected, setSelected] = useState()
  const [filteredPosts, setFilteredPosts] = useState([])

  let query = null
  if (typeof document !== "undefined") {
    query = document.location.search
  }

  useEffect(() => {
    if (!selected) {
      setFilteredPosts(posts)
      return
    }

    setFilteredPosts(
      filter(posts, post => post.frontmatter.tags.indexOf(selected) !== -1)
    )
  }, [selected])

  useEffect(() => {
    const q = queryString.parse(query)["q"]
    // 예전 주소 /tags/?q=태그 로 들어오면 그 태그 페이지로 옮긴다. 밖에 이미 퍼진
    // 링크가 있어서 걸러내기도 남겨 두지만, 같은 내용을 두 주소로 보여 줄 이유는 없다.
    // 있는 태그일 때만 옮긴다. 없는 태그를 옮기면 404 가 된다.
    if (q && tags.some(t => tagSlug(t.fieldValue) === tagSlug(q))) {
      navigate(tagPath(q), { replace: true })
      return
    }
    setSelected(q)
  }, [query])

  return (
    <Layout>
      <SEO
        title={`태그 - ${title}`}
        description="글을 태그별로 모아 봅니다."
        url={`${siteUrl}/tags/`}
      />

      <TagListWrapper>
        {selected ? (
          <Title size="sm">
            There are {filteredPosts.length} post
            {filteredPosts.length > 1 && "s"} that match #{selected}.
          </Title>
        ) : (
          <Title size="sm">
            There are {tags.length} tag{tags.length > 1 && "s"}.
          </Title>
        )}

        <TagList count tagList={tags} selected={selected} />
      </TagListWrapper>

      <VerticleSpace size={32} />

      <PostList postList={filteredPosts} />
    </Layout>
  )
}

export default TagsPage

export const pageQuery = graphql`
  query {
    site {
      siteMetadata {
        title
      }
    }
    allMarkdownRemark(sort: { frontmatter: { date: DESC } }) {
      nodes {
        excerpt(pruneLength: 200, truncate: true)
        fields {
          slug
        }
        frontmatter {
          date(formatString: "MMMM DD, YYYY")
          update(formatString: "MMM DD, YYYY")
          # scripts/verify-build-seo.js 가 이 page-data 로 태그 페이지의 sitemap lastmod 를
          # 맞춰 본다. 화면에는 안 쓴다.
          isoDate: date(formatString: "YYYY-MM-DD")
          isoUpdate: update(formatString: "YYYY-MM-DD")
          title
          tags
        }
      }
    }
  }
`
