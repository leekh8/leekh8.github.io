import React from "react"
import styled from "styled-components"
import { Link } from "gatsby"

import { tagPath, isValidTag } from "../../../tag-path"

const TagListWrapper = styled.div`
  margin-bottom: 16px;
  word-break: break-all;
`

const TagLink = styled.div`
  display: inline-block;
  padding: 4px 10px;
  margin-right: 6px;
  margin-bottom: 6px;
  border-radius: 50px;
  background-color: ${props =>
    props.selected
      ? props.theme.colors.selectedTagBackground
      : props.theme.colors.tagBackground};
  color: ${props =>
    props.selected
      ? props.theme.colors.selectedTagText
      : props.theme.colors.tagText};
  text-decoration: none;
  font-size: var(--fs-sm);
  transition: all 0.2s;

  &:hover {
    background-color: ${props =>
      props.selected
        ? props.theme.colors.hoveredSelectedTagBackground
        : props.theme.colors.hoveredTagBackground};
  }
`

const spaceToDash = text => {
  return text.replace(/\s+/g, "-")
}

// 태그 링크는 서버에서 그린 태그 페이지(/tags/{태그}/)로 보낸다. 예전의 /tags/?q=태그 는
// robots.txt 가 막는 주소라 크롤러가 태그를 따라 글에 닿지 못했다. 주소 규칙은
// tag-path.js 에 있고 gatsby-node.js 가 같은 함수로 페이지를 만든다.
const TagList = ({ tagList, count, selected }) => {
  if (!tagList) return null

  if (!count) {
    return (
      <TagListWrapper>
        {tagList.filter(isValidTag).map((tag, i) => (
          <Link key={JSON.stringify({ tag, i })} to={tagPath(tag)}>
            <TagLink>{spaceToDash(tag)}</TagLink>
          </Link>
        ))}
      </TagListWrapper>
    )
  }

  return (
    <TagListWrapper>
      {tagList.map((tag, i) => (
        <Link
          key={JSON.stringify({ tag, i })}
          to={selected === tag.fieldValue ? "/tags/" : tagPath(tag.fieldValue)}
        >
          <TagLink selected={tag.fieldValue === selected}>
            {spaceToDash(tag.fieldValue)} ({tag.totalCount})
          </TagLink>
        </Link>
      ))}
    </TagListWrapper>
  )
}

export default TagList
