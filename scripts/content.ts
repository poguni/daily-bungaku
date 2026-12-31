// 작품 데이터 도구. content/<작품>/을 읽어 검사하고 Supabase에 등록한다.
//   npm run content:check -- <작품>   검사하고 확인용 표(review.html)를 만든다
//   npm run content:push -- <작품>    관리자로 로그인해 등록한다
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkContent, countChars, episodeText } from '../src/domain/content.ts'
import { pushWork } from './push.ts'
import { reviewPage } from './review.ts'
import { loadWork } from './work.ts'

const [command, slug] = process.argv.slice(2)
if (!slug) throw new Error('작품 폴더 이름을 적어 주세요. 예: npm run content:check -- kumo-no-ito')

const work = loadWork(slug)
const problems = checkContent(work.content)
for (const { level, where, message } of problems) console.log(`${level === 'error' ? '오류' : '주의'} [${where}] ${message}`)
for (const episode of work.content.episodes)
  console.log(`${episode.episode_no}회: 문장 ${episode.sentences.length}개, ${countChars(episodeText(episode))}자`)
console.log(`뜻풀이 ${work.content.glosses.length}개`)

if (problems.some((p) => p.level === 'error')) {
  console.log('오류를 고친 뒤 다시 실행해 주세요.')
  process.exitCode = 1
} else if (command === 'push') {
  await pushWork(work).catch((error: Error) => {
    console.log(`등록하지 못했습니다. ${error.message}`)
    process.exitCode = 1
  })
} else {
  const path = join('content', slug, 'review.html')
  writeFileSync(path, reviewPage(work))
  console.log(`검사를 통과했습니다. 확인용 표: ${path}`)
}
