---
title: "React 입문: SPA, 컴포넌트, JSX 기본 개념"
description: "React의 기본 개념인 SPA, 컴포넌트 기반 개발, JSX 문법을 처음부터 정리합니다. Virtual DOM의 동작 원리, 함수형 컴포넌트 작성법, React 개발 환경 구성까지 다룹니다."
date: 2023-05-01
update: 2024-03-27
tags:
  - React
  - SPA
  - Component
  - Hook
  - JSX
  - npm
  - Basic
series: "React Basic"
---

## React 기초 정리

React는 웹 프론트엔드 개발에 쓰는 JavaScript 라이브러리다.
사용자 인터페이스를 만들기 위해 개발되었고, 컴포넌트 단위로 개발할 수 있다.

React의 기본 개념과 왜 React를 배워야 하는지, React의 특징, JSX의 활용, SPA의 개념, JSX와 일반 JavaScript의 차이점, Component의 개념과 활용, Component의 데이터 관리 방법을 알아본다.

## [React](https://react.dev/)란?

- 정의: React는 사용자 인터페이스를 만들기 위한 JavaScript 라이브러리다. Facebook에서 개발했고, 컴포넌트 기반 개발을 지향한다.[^1]
- 특징:
  - Component: UI를 독립적인 단위로 나눠 구현하고, 여러 컴포넌트를 조합해 한 페이지를 만든다.
  - Virtual DOM: 가상의 DOM을 메모리에 저장하고, 실제 DOM과 동기화하는 프로그래밍 개념이다. 이 방식으로 성능을 높인다.
  - JSX: JavaScript 안에서 HTML과 비슷한 문법으로 UI를 표현한다. 그래서 UI 구조를 코드에서 바로 읽을 수 있다.

### SPA (Single Page Application)와 전통적인 사이트 비교

- 전통적인 사이트: 페이지 변경이 필요할 때마다 서버에 요청하여 새로운 HTML을 받아오는 방식.
  이 과정에서 페이지 전체를 새로 불러온다.

  ```mermaid
  sequenceDiagram
    Client->>+Server: 최초 접속 요청
    Server-->>+Client: HTML 전달
    Client->>+Server: 데이터 전달 (Form Post)
    Server-->>+Client: HTML 전달
  ```

- SPA: 초기 로딩 시 서버로부터 HTML을 받아온 후, 이후의 페이지 변경은 AJAX 통신으로 필요한 데이터만 JSON 형태로 받아와서 클라이언트에서 렌더링한다.
  이 방식은 React를 포함한 현대적인 JavaScript 프레임워크/라이브러리에서 널리 사용된다.

  ```mermaid
  sequenceDiagram
    Client->>+Server: 최초 접속 요청
    Server-->>+Client: HTML 전달
    Client->>+Server: 데이터 전달 (AJAX 통신)
    Server-->>+Client: JSON 전달
  ```

## React를 공부해야 하는 이유

- 생산성과 재사용성: 컴포넌트와 Hook으로 생산성을 높이고, 코드를 다시 쓰기 쉽게 한다.
- 풍부한 자료와 라이브러리: React는 널리 사용되기 때문에 다양한 자료와 오픈소스 라이브러리를 쉽게 찾을 수 있다.
- 다양한 사용처: React를 배우면 웹 애플리케이션뿐만 아니라 React Native로 모바일 애플리케이션 개발에도 활용할 수 있다.

React는 현재 웹 개발에서 널리 쓰이는 도구다.
시작하기 전에 JavaScript 기초를 알아 두는 편이 좋다.

## React의 특징 정리

React의 주요 특징을 자세히 살펴본다.[^2]

### HTML과 JS 함께 사용하기

- 전통적인 방식 (jQuery 사용 예): HTML 요소를 JavaScript로 동적으로 추가하는 방식.
  코드가 복잡해지고 유지보수가 어려워질 수 있다.

  ```javascript
  $("#todo-list").append(
    "<li><span>" +
      value +
      "</span><button type='button' class='complete'>complete</button> <button type='button' class='delete'>delete</button></li>"
  )
  ```

- React 방식 (JSX 사용 예): HTML과 JavaScript를 함께 써서 UI를 선언적으로 표현한다.
  코드가 더 짧고 읽기 쉽다.

  ```jsx
  <ol id="todo-list">
    {todoList.map((item, index) => (
      <li className={item.isCompleted ? "completed" : ""}>
        <span>{item.value}</span>
        <button onClick={() => handleCompleteClick(index)}>complete</button>
        <button onClick={() => handleDeleteClick(index)}>delete</button>
      </li>
    ))}
  </ol>
  ```

### Component 기반 개발

- React는 컴포넌트 기반으로 개발된다.
  각 컴포넌트는 독립적인 단위이고 다시 쓸 수 있어서, 복잡한 UI도 작은 단위로 나눠 구성할 수 있다.

  ```jsx
  const App = () => {
    const text = "hello world"
    return <span>{text}</span>
  }
  ```

### State로 데이터 관리

- React에서는 state를 사용하여 컴포넌트의 상태를 관리한다. state가 변경될 때마다 컴포넌트는 자동으로 다시 렌더링된다.
  ```jsx
  const [todoList, setTodoList] = useState([])
  const [inputValue, setInputValue] = useState("")
  ```

JSX, 컴포넌트, 상태 관리가 React 개발의 기본이다.
React를 배우려면 이 세 개념부터 이해해야 한다.

## Create React App(CRA), Node.js, NPM 정리

Create React App(CRA)은 React 프로젝트를 쉽게 시작하게 해 주는 도구다.[^3]
Facebook이 만들었고, 프로젝트 생성부터 다양한 개발 도구를 제공한다.
CRA로 React 프로젝트를 시작하려면 Node.js와 NPM이 있어야 한다.

### Create React App(CRA)

- 개요: React 프로젝트를 쉽게 생성하게 해 주는 Boilerplate다.
  직접 스크립트를 추가해서 쓸 수도 있지만, CRA를 쓰면 더 편하다.
- 장점:
  - 개발에 집중할 수 있도록 환경을 구성해준다.
  - 다양한 브라우저에서 작동할 수 있도록 transcompile을 지원한다. (예: babel, webpack)
- 사용 방법:[^4]
  ```bash
  npx create-react-app <directory name>
  cd <directory name>
  npm start
  ```
- [공식 문서 및 자세한 정보](https://create-react-app.dev/)

### Node.js와 NPM

- Node.js:
  - 서버 프로그래밍에 주로 쓰는 JavaScript 기반 소프트웨어 플랫폼.
  - 프론트엔드 개발자가 서버 개발에 쉽게 접근할 수 있도록 도와준다.
  - CRA를 사용한 React 프로젝트 생성 시 개발 환경 및 테스트 서버로 활용된다.
- NPM (Node Package Manager):
  - Node.js 환경에서 사용할 수 있는 패키지와 라이브러리를 관리하는 저장소.
  - 패키지 관리와 서버 실행, 관리에 필요한 다양한 명령어를 제공한다.
- 설치 및 사용:
  - Node.js 설치:
    - [Node.js 공식 홈페이지](https://nodejs.org/en) 에서 LTS 버전을 다운로드하고 설치한다.
  - 버전 확인: `node -v` 명령어로 설치된 Node.js 버전을 확인할 수 있다.

### React 프로젝트 생성 과정

1. Node.js 설치: 위에서 언급한 대로 LTS 버전을 설치.
2. 프로젝트 생성: `npx create-react-app <directory name>` 명령어를 사용.
3. 프로젝트 실행: 생성된 디렉토리로 이동한 후 npm start 명령어로 프로젝트를 실행.

### npm 명령어

- `npm install`: package.json에 정의된 의존성 패키지들을 설치.
- `npm install <package name>`: 원하는 패키지를 설치.
- `npm install <package name>@<version>`: 특정 버전의 패키지를 설치.
- `npm install <git repository 주소>`: git repository로부터 패키지를 설치.
- `npm start`: Node.js를 이용해 프로젝트를 실행.
- `npm build`: 프로젝트를 빌드.
- [더 많은 명령어 참고](https://docs.npmjs.com/cli/v9/commands?v=true)

CRA, Node.js, NPM으로 React 프로젝트를 시작하고 관리할 수 있다.

### React 프로젝트의 기본 구조와 JSX 소개

React 프로젝트를 시작하면 몇 가지 디렉토리와 파일이 기본으로 생성된다.
이 파일들을 알면 프로젝트 구조를 이해하고 관리하기 쉽다.
JSX는 React 개발에 쓰는 문법으로, HTML과 비슷하게 생겼지만 JavaScript를 확장한 문법이다.[^5]

#### Directory 구조

- `./node_modules/`: npm을 이용해 설치한 패키지 모음.
- `./public/`: 정적인 파일들(HTML, 이미지 등)의 모음.
- `./src/`: 리액트 개발을 위한 주요 소스 파일들이 위치한다.
- `./.gitignore`: git에 올리지 않을 파일 설정을 포함한다.
- `./package.json`: 프로젝트 관련 정보와 사용 패키지 명세 파일.
  패키지 버전은 ^, <=, >= 등의 기호로 범위를 표현할 수 있다.
- `./README.md`: 프로젝트에 관한 설명을 작성하는 파일.

#### 설치한 라이브러리 불러오기

```jsx
import "package name" // CSS나 import만으로 역할을 하는 라이브러리
import something from "package name" // 기본적으로 불러와 활용할 때
import { a, b } from "package name" // 패키지 내 일부만 가져올 때
import * as something from "package name" // default로 export되지 않은 경우
```

## JSX 소개

JSX는 JavaScript를 확장한 문법으로, UI가 어떻게 생겨야 하는지 설명하기 위해 React와 함께 사용된다.
JSX는 React "엘리먼트"를 생성하며, HTML과 비슷하게 생겼지만 JavaScript의 모든 기능을 포함한다[^6].

### JSX의 장점

- 개발 편의성 향상
- 협업 용이, 생산성 향상
- 문법 오류와 코드량 감소

### JSX의 특징

- HTML 태그 내에서 JavaScript 연산을 간결하게 표현할 수 있다.
- HTML과의 차이점으로는 class 대신 className을 사용하고, 스타일은 객체 형태로 표현한다.
- 닫는 태그가 필수이며, 최상단 element는 반드시 하나여야 한다.

#### JSX와 JavaScript의 차이점

- JSX는 사용자 인터페이스를 정의하는 데 쓰며, HTML처럼 보이지만 실제로는 JavaScript다.
- React에서는 JSX로 컴포넌트를 정의하고, 그 컴포넌트로 UI를 구성한다. 기존에 JavaScript와 HTML을 따로 쓰던 방식과 다르다[^7].

React 프로젝트의 구조와 JSX를 이해하면 React 애플리케이션 개발을 시작하기 쉽다.

#### 브라우저에 데이터 저장과 UI 업데이트 방법

브라우저에 데이터를 저장하고 UI를 업데이트하는 방법은 기술 스택에 따라 다르다.
JavaScript와 React는 이 작업을 서로 다른 방식으로 처리한다.

#### 브라우저에 데이터 저장 방법

##### JavaScript

- 사용자 데이터는 주로 DOM에 저장된다.
  DOM은 브라우저가 만들고 유지 관리하는 전체 HTML을 나타낸다.
- 사용자가 데이터를 입력하면, 개발자는 DOM에서 해당 값을 찾아 추출해야 한다.
  이 과정은 관리가 번거로울 수 있다[^8].

##### React

- React에서는 제어 컴포넌트를 사용하여 사용자 입력을 기반으로 상태를 관리하고 업데이트한다.
  DOM에 의존하지 않고 JS 변수에 애플리케이션의 상태를 저장하는 방식이다.
- 애플리케이션이 커질수록 이 방식의 차이가 커지고, 코드 관리가 편해진다.

#### UI 업데이트 방법

##### JavaScript

- UI 업데이트를 위해, 개발자는 DOM에서 요소를 찾고, 이벤트 리스너를 설정하여 사용자 상호작용에 반응해야 한다.
  이 과정은 복잡하고 관리하기 어려울 수 있다.

##### React

- React는 상태가 바뀌면 UI를 자동으로 업데이트한다. 상태 변경을 감지하고 필요한 UI 부분만 업데이트한다.
- 그래서 개발자는 UI 업데이트 로직보다 사용자 상호작용과 애플리케이션 상태 관리에 집중할 수 있다[^9].

브라우저에 데이터를 저장하고 UI를 업데이트하는 방법은 어떤 기술을 쓰느냐에 따라 달라진다. JavaScript는 DOM을 직접 조작하고, React는 상태 관리로 UI를 선언적으로 다룬다.

## React 컴포넌트

React에서 페이지를 구성하는 기본 단위인 컴포넌트를 알아본다.
컴포넌트는 React 애플리케이션을 이루는 단위이고, 다시 쓸 수 있는 코드 묶음이다.

### 컴포넌트란?

- React에서의 역할: 페이지를 구성하는 최소 단위로, 재사용 가능한 UI 조각.
- 네이밍 규칙: 컴포넌트의 이름은 대문자로 시작한다.
  일반 HTML 요소와 구별하기 위해서다.

#### 컴포넌트의 종류

- Class 컴포넌트: 초기 React에서 주로 쓰였고, Java 개발자에게 익숙한 개념이다.
  React의 생명 주기를 쉽게 파악할 수 있다.
- Function 컴포넌트: React v16부터 추가된 기능으로, 현재는 대부분의 컴포넌트가 이 형태로 사용된다.
  Hook으로 상태를 관리할 수 있다.

#### Controlled Component와 Uncontrolled Component

- Controlled Component: form으로 입력을 받을 때, 각 input의 데이터를 state로 직접 관리한다.
- Uncontrolled Component: React로 input의 데이터를 직접 관리하지 않고, 필요할 때 DOM에서 직접 값을 가져온다.

#### 컴포넌트의 특징

- Props(Properties): 컴포넌트의 속성으로, 상위 컴포넌트로부터 데이터를 전달받는다.
- Children: 컴포넌트 안에 작성된 하위 요소로, props의 일부로 취급된다.

#### 컴포넌트의 데이터 관리

- Props로 데이터 전달: 컴포넌트 간 데이터는 props로 부모에서 자식에게 전달된다.
- State로 내부 데이터 관리: 컴포넌트 내에서 데이터를 관리할 때는 state를 사용한다.

컴포넌트로 UI를 모듈 단위로 나누고, 다시 쓸 수 있는 코드를 만든다.
데이터 관리에 대한 더 자세한 정보는 [여기](https://blog.stackademic.com/data-handling-in-react-components-props-state-and-best-practices-1c74ae800b43)에서 확인할 수 있다.

[^1]: https://ko.legacy.reactjs.org/tutorial/tutorial.html
[^2]: https://www.elancer.co.kr/blog/view?seq=167
[^3]: https://create-react-app.dev/
[^4]: https://legacy.reactjs.org/docs/create-a-new-react-app.html
[^5]: https://ko.legacy.reactjs.org/docs/introducing-jsx.html
[^6]: https://ko.legacy.reactjs.org/docs/introducing-jsx.html
[^7]: https://www.w3schools.com/react/react_css.asp
[^8]: https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Client-side_web_APIs/Client-side_storage
[^9]: https://www.linkedin.com/pulse/understanding-react-reconciliation-heartbeat-ui-updates-rostami

---

## 이어서 읽기

- [React Props와 State 정리](/react-2-props-state/): React 기초 2편, 컴포넌트 간 데이터 전달 방법
- [React Hooks 정리](/React-3-Hooks/): React 기초 3편, useState, useEffect, 커스텀 훅
- [JavaScript 비동기 처리 가이드](/javascript-async/): React를 배우기 전에 알아야 할 JS 비동기 처리
