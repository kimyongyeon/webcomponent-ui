# Formatted Input Component 가이드

이 라이브러리는 웹 애플리케이션을 위한 강력하고 설정 가능한 입력 컴포넌트를 제공합니다.

## 1. 기본 사용법 (Basic Usage)

표준 컴포넌트(`formatted-input`) 또는 의미론적 래퍼(`input-kor` 등)를 사용할 수 있습니다.

```html
<script src="formatted-input.js" defer></script>

<!-- 표준 사용 -->
<formatted-input placeholder="텍스트 입력..."></formatted-input>

<!-- 의미론적 래퍼 사용 -->
<input-kor placeholder="한글만 입력"></input-kor>
<input-eng placeholder="영어만 입력"></input-eng>
<input-num placeholder="숫자만 입력"></input-num>
```

## 2. 입력 제한 (Input Restrictions)

`allowed-pattern` 속성을 통해 입력 가능한 문자를 제한합니다.

- `number`: 숫자(0-9)만 허용
- `english`: 영문(a-z, A-Z)만 허용
- `korean`: 한글만 허용
- `[regex]`: 커스텀 정규식 (예: `[a-f0-9]`)

```html
<formatted-input allowed-pattern="number"></formatted-input>
<formatted-input allowed-pattern="[a-f0-9]"></formatted-input> <!-- 16진수만 -->
```

## 3. 포맷팅 및 마스킹 (Formatting & Masking)

### 자동 포맷팅 (`mask`)
전화번호나 카드번호 같은 형식을 자동으로 맞춰줍니다.
- `0`: 숫자 자리
- `A`: 영문 자리
- `*`: 모든 문자 자리
- `-`, ` ` 등: 구분자 (자동 삽입됨)

```html
<!-- 전화번호 -->
<formatted-input mask="000-0000-0000" placeholder="010-..."></formatted-input>

<!-- 신용카드 -->
<formatted-input mask="0000-0000-0000-0000"></formatted-input>
```

### 텍스트 변환 (`text-transform`)
입력 시 대소문자를 자동으로 변환합니다.
- `uppercase`: 대문자로 변환
- `lowercase`: 소문자로 변환

```html
<formatted-input text-transform="uppercase"></formatted-input>
```

## 4. 보안 기능 (Security Features)

### 보안 마스킹 (`secure-mask`)
주민등록번호 뒷자리와 같이 민감한 정보를 별표(`*`)로 가려서 표시합니다.
- 패턴에 `*`를 사용하면 해당 위치의 문자는 화면에 `*`로 표시됩니다.
- **중요**: 내부적으로는 **원래 값(Real Value)**을 저장하고 있습니다. `.value` 속성으로 접근 시 마스킹되지 않은 원본 데이터를 얻을 수 있습니다.

```html
<!-- 주민번호 예시: 123456-1****** -->
<formatted-input secure-mask="000000-0******"></formatted-input>
```

### 지연 마스킹 / 엿보기 효과 (`mask-delay`)
모바일 비밀번호 입력처럼, 마지막으로 입력한 글자를 잠시 보여준 뒤 가립니다. (오타 확인용)
- 단위: 밀리초(ms)

```html
<!-- 입력 시 1초 동안 숫자가 보였다가 *로 변함 -->
<formatted-input 
    secure-mask="000000-0******" 
    mask-delay="1000">
</formatted-input>
```

## 5. 유효성 검사 (Validation)

### 기본 속성
- `required`: 필수 입력 필드 지정.
- `min-length="N"`: 최소 N글자 이상 입력 필요.
- `max-length="N"`: 최대 N글자까지 입력 가능.
- `validate-pattern="^regex$"`: 입력 완료 후 전체 값에 대한 정규식 검증.

### 커스텀 검증 함수 (`customValidator`)
자바스크립트 함수를 연결하여 복잡한 로직을 처리할 수 있습니다.

```javascript
const input = document.getElementById('my-input');
input.customValidator = (value) => {
    return value.includes('admin'); // true 또는 false 반환
};
```

## 6. UX 기능 (UX Features)

### 에러 메시지 표시 (`error-target`)
유효성 검사 실패 시, 지정된 ID를 가진 요소에 에러 메시지를 표시합니다.

```html
<formatted-input error-target="err-msg-1" error-message="입력을 확인하세요!"></formatted-input>
<div id="err-msg-1"></div>
```

### 포커스 자동 이동 (`next-focus`)
엔터(Enter) 키 입력 시, 지정된 ID를 가진 요소로 포커스를 이동시킵니다.

```html
<formatted-input next-focus="input-2"></formatted-input>
<formatted-input id="input-2"></formatted-input>
```

## 7. 속성 참조 (Attributes Reference)

| 속성 (Attribute) | 설명 | 예시 |
|---|---|---|
| `allowed-pattern` | 입력 허용 패턴 (키워드 또는 정규식) | `number`, `english`, `korean` |
| `mask` | 자동 포맷팅 패턴 | `000-0000-0000` |
| `secure-mask` | 부분 가리기 패턴 (`mask`보다 우선) | `000000-0******` |
| `mask-delay` | 보안 마스킹 지연 시간 (ms) | `1000` |
| `text-transform` | 대소문자 변환 (`uppercase`, `lowercase`) | `uppercase` |
| `validate-pattern` | 최종 값 유효성 검증 정규식 | `^\w+@\w+\.\w+$` |
| `error-target` | 에러 메시지를 표시할 요소의 ID | `error-div-id` |
| `next-focus` | 엔터 키 입력 시 이동할 요소의 ID | `next-input-id` |
