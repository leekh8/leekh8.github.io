import React, { useState, useEffect } from "react"
import styled from "styled-components"
import _ from "lodash"

import { Link } from "gatsby"

import Title from "components/Title"
import Divider from "components/Divider"
import TagList from "components/TagList"

const PostListWrapper = styled.div`
  @media (max-width: 768px) {
    padding: 0 10px;
  }
`

const PostWrapper = styled.div`
  position: relative;
  top: 0;
  transition: all 0.5s;

  @media (max-width: 768px) {
    padding: 0 5px;
  }
`

const Meta = styled.p`
  margin-bottom: 16px;
  font-size: var(--fs-base);
  color: ${props => props.theme.colors.tertiaryText};
`

const Excerpt = styled.p`
  margin-bottom: 20px;
  line-height: 1.65;
  font-size: var(--fs-md);
  color: ${props => props.theme.colors.secondaryText};
  word-break: break-all;
`

const checkIsScrollAtBottom = () => {
  return (
    document.documentElement.scrollHeight -
      document.documentElement.scrollTop <=
    document.documentElement.clientHeight + 100
  )
}

// showAll 이면 처음부터 전부 그린다. 태그 페이지처럼 글 목록 자체가 크롤러의
// 길이 되는 페이지는 스크롤로 붙이는 방식이면 11번째 글부터 HTML 에 링크가 없다.
const PostList = ({ postList, showAll }) => {
  const [postCount, setPostCount] = useState(10)

  const handleMoreLoad = _.throttle(() => {
    if (checkIsScrollAtBottom() && postCount < postList.length) {
      setTimeout(() => setPostCount(postCount + 10), 300)
    }
  }, 250)

  useEffect(() => {
    window.addEventListener("scroll", handleMoreLoad)

    return () => {
      window.removeEventListener("scroll", handleMoreLoad)
    }
  }, [postCount, postList])

  useEffect(() => {
    setPostCount(10)
  }, [postList])

  const visible = showAll ? postList : postList.slice(0, postCount)

  return (
    <PostListWrapper>
      {visible.map((post, i) => {
        const { title, description, date, tags } = post.frontmatter
        const { excerpt } = post
        const { slug, timeToRead } = post.fields

        return (
          <React.Fragment key={slug}>
            <PostWrapper>
              <Title size="bg">
                <Link to={slug}>{title}</Link>
              </Title>
              <Meta>
                {date}
                {timeToRead && <span> · {timeToRead} min read</span>}
              </Meta>
              {description ? (
                <Excerpt>{description}</Excerpt>
              ) : (
                <Excerpt>{excerpt}</Excerpt>
              )}
              <TagList tagList={tags} />
            </PostWrapper>

            {visible.length - 1 !== i && <Divider mt="20px" mb="16px" />}
          </React.Fragment>
        )
      })}
    </PostListWrapper>
  )
}

export default PostList
