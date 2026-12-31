import { countChars, episodeText, type Token } from '../src/domain/content.ts'
import type { loadWork } from './work.ts'

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

const ruby = (token: Token) =>
  (token.f ?? [[token.s, token.r ?? '']])
    .map(([s, r]) => (r ? `<ruby>${escape(s)}<rt>${escape(r)}</rt></ruby>` : escape(s)))
    .join('')

/** 사람이 확인할 표를 만든다. 뜻풀이는 처음 나온 문장에만 적는다 */
export function reviewPage({ file, content }: ReturnType<typeof loadWork>) {
  const glosses = new Map(content.glosses.map((g) => [g.id, g]))
  const shown = new Set<string>()

  const episodes = content.episodes.map((episode) => {
    const sentences = episode.sentences.map((sentence) => {
      const text = sentence.tokens
        .map((t) => {
          if (t.g && glosses.get(t.g)?.kind === 'archaic') return `<u class="old">${ruby(t)}</u>`
          return t.h ? `<u>${ruby(t)}</u>` : ruby(t)
        })
        .join('')
      const rows = sentence.tokens.map((token) => {
        const gloss = token.g && !shown.has(token.g) && glosses.get(token.g)
        if (!gloss) return ''
        shown.add(gloss.id)
        const cells = [gloss.reading, gloss.meaning_ko, gloss.note_ko, gloss.modern_form ?? '']
        return `<tr><th lang="ja">${escape(gloss.base_form)}</th>${cells.map((c) => `<td>${escape(c)}</td>`).join('')}</tr>`
      })
      return `<section><h3>${episode.episode_no}회 ${sentence.position}번</h3>
<p class="ja" lang="ja">${text}</p><p class="ko">${escape(sentence.translation_ko)}</p>
<table><tr><th>기본형</th><th>읽는 법</th><th>뜻</th><th>설명</th><th>오늘날 표현</th></tr>${rows.join('')}</table></section>`
    })
    const info = [
      ['회차 제목', episode.title_ko],
      ['홈 문구', episode.headline_ko],
      ['홈 인용문', episode.quote_ja],
      ['지난 줄거리', episode.recap_ko || '(없음)'],
      ['글자 수', `${countChars(episodeText(episode))}자`],
    ]
    return `<h2>${episode.episode_no}회</h2><table>${info.map(([k, v]) => `<tr><th>${k}</th><td>${escape(v)}</td></tr>`).join('')}</table>${sentences.join('')}`
  })

  const { work } = file
  const characters = (work.characters as Record<string, string>[]).map((c) => `${c.name_ko}: ${c.desc_ko}`)
  const info = [
    ['작품 소개', work.intro_ko],
    ['작가 소개', work.author_intro_ko],
    ['레벨', `${work.level}(추정)`],
    ['인물', characters.join(' / ')],
    ['바꾼 점', work.change_note_ko],
  ]
  return `<!DOCTYPE html>
<html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>확인용: ${escape(work.title_ja)}</title>
<style>
body { max-width: 60rem; margin: 2rem auto; padding: 0 1rem; font: 1rem/1.7 "Malgun Gothic", sans-serif; color: #222; background: #fff }
.ja { font: 1.4rem/2.4 "Yu Mincho", serif } .ja rt { font-size: .5em } u { text-decoration: underline #1d6757; text-underline-offset: .3em } u.old { text-decoration: underline dotted #b3541e }
.ko { padding-left: .8rem; border-left: 3px solid #9bb } section { margin: 2.5rem 0 } h3 { margin: 0; font-size: 1rem; color: #567 }
table { width: 100%; border-collapse: collapse; font-size: .92rem } th, td { padding: .35rem .5rem; border: 1px solid #ccc; text-align: left; vertical-align: top } th { white-space: nowrap }
</style>
<h1 lang="ja">${escape(work.title_ja)} (${escape(work.title_ko)})</h1>
<p>실선 밑줄은 어려운 단어, 점선은 옛 표현입니다. 뜻풀이는 처음 나온 문장에만 적었습니다.</p>
<h2>정해 주실 점</h2><ol>${file.questions_ko.map((q) => `<li>${escape(q)}</li>`).join('')}</ol>
<h2>작품 정보</h2><table>${info.map(([k, v]) => `<tr><th>${k}</th><td>${escape(String(v))}</td></tr>`).join('')}</table>
${episodes.join('\n')}</html>
`
}
