---
title: "2. 빠르게 시작하기"
description:
date: 2021-04-02
update: 2021-04-02
tags:
  - hoodie
  - quick-start
series: "gatsby-starter-hoodie 로 블로그 시작하기"
---

아래 단계를 따라 블로그를 시작하세요.

## 1. Gatsby 사이트 생성

> 컴퓨터에 **node.js** 와 **gatsby-cli** 가 설치되어 있어야합니다.

```
$ npx gatsby new my-hoodie-blog https://github.com/devHudi/gatsby-starter-hoodie
```

## 2. 개발 서버 시작

```
$ cd my-hoodie-blog
$ npm run start
```

이제 localhost:8000 으로 블로그에 접속할 수 있습니다.

## 3. Github 레포지토리 생성

Utterance 댓글 위젯은 **Github 이슈 시스템** 기반입니다. 따라서 각 블로그 별 Github 레포지토리가 필요합니다. Github Pages 나 Netlify 로 블로그를 배포하려면 Github 레포지토리가 있어야 합니다.

만약 Github 레포지토리를 생성하는 법을 모른다면, [Github 공식 문서](https://docs.github.com/en/github/getting-started-with-github/create-a-repo) 를 참조하세요.

### 원격 레포지토리 등록

```
git remote add origin https://github.com/{YOUR_GITHUB_NAME}/{YOUR_REPOSITORY_NAME}
```

## 4. blog-config.js 작성

```javascript
module.exports = {
  title: "MY BLOG",
  description: "Hello, This is my blog",
  author: "YOUR NAME",
  siteUrl: "https://myblog.com",
  links: {
    github: "https://github.com",
    facebook: "https://www.facebook.com",
    instagram: "https://www.instagram.com",
    etc: "https://www.google.com/",
  },
  utterances: {
    repo: "{YOUR_GITHUB_NAME}/{YOUR_REPOSITORY_NAME}",
    type: "pathname",
  },
}
```

gatsby-starter-hoodie 는 `blog-config.js` 라는 설정 파일을 제공합니다. 이 파일에서 블로그 정보, 작성자 프로필, Utterance 설정 등을 작성할 수 있습니다. 블로그에 맞게 `blog-config.js` 를 설정하세요. 단, `utterances.type` 속성은 수정하지 않는 것을 권장합니다.

### 프로필 이미지 변경

`static/profile.png` 에 위치한 이미지 파일을 원하는 이미지 파일로 교체하세요. 만약 파일명을 변경하고 싶다면, `src/components/Bio.jsx` 의 소스코드를 수정해야합니다.

## 5. 포스트 추가

마크다운 포스트는 `contents/posts` 경로에 위치해있습니다. 해당 경로에서 글을 작성할 수 있습니다. [여기를 클릭하여](https://devHudi.github.io/gatsby-starter-hoodie/writing-guide) 더 자세한 글 작성 방법을 확인하세요.

## 6. 블로그 배포하기

### 6-1 Netlify 로 배포

[A Step-by-Step Guide: Gatsby on Netlify](https://www.netlify.com/blog/2016/02/24/a-step-by-step-guide-gatsby-on-netlify/) 문서를 참조하여, Netlify 를 Github 레포지토리와 연결할 수 있습니다.

Github 레포지토리와 연결하면 레포지토리에 변경사항이 생길 때마다 블로그에 자동으로 배포됩니다.

### 6-2. Github Pages 로 배포

#### 상황 1

레포지토리 이름이 `{YOUR_GITHUB_NAME}.github.io` 형태일 경우, 아래 명령어를 실행해주세요.

```
$ npm run deploy-gh
```

#### 상황 2

레포지토리 이름이 `{YOUR_GITHUB_NAME}.github.io` 형태가 아닐 경우, 아래 명령어를 실행해주세요.

```
$ npm run deploy-gh-prefix-paths
```

이때는 `gatsby-config.js` 에서 `pathPrefix` 를 레포지토리 이름으로 바꿔야합니다.

### 6-3. 다른 플랫폼

```
$ npm run build
```

위 명령어로 Gastby 웹사이트를 빌드할 수 있습니다. 빌드 결과물은 `/public` 에 저장됩니다. 사용 중인 플랫폼의 배포 명령으로 `/public` 디렉토리를 배포하세요.

## 7. 커스터마이징

### 프로젝트 구조

아래 프로젝트 구조를 참고하여 커스터마이징 할 수 있습니다.

```
├── node_modules
├── contents
│   └── posts // your articles are here
├── public // build outputs are here
└── src
    ├── assets
    │   └── theme // theme config is here
    ├── components
    │   └── Article
    │       └── Body
    │           └── StyledMarkdown
    │               └── index.jsx // markdown styles are here
    │   ...
    ├── fonts // webfonts are here
    ├── hooks
    ├── images
    ├── pages // page components are here
    ├── reducers
    ├── templates // post components are here
    └── utils
```
