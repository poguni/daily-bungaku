import { useCallback, useState } from 'react'
import { EmptyState } from '../../components/EmptyState.tsx'
import { loadDraft, type WorkDraft } from '../../data/admin.ts'
import { LoadNotice } from './LoadNotice.tsx'
import { useLoad } from './useLoad.ts'
import { WorkForm } from './WorkForm.tsx'

const EMPTY: WorkDraft = {
  title_ja: '',
  title_reading: '',
  title_ko: '',
  intro_ko: '',
  author: '',
  author_ko: '',
  author_intro_ko: '',
  author_death_year: null,
  level: 'N3',
  text_type: 'original',
  change_note_ko: '',
  source_info: {},
  copyright_check: {},
  source_text: '',
}

export function WorkEditor({ workId }: { workId: string }) {
  const isNew = workId === 'new'
  // 저장이 도중에 끊겨 다시 눌러도 작품이 두 개 생기지 않게 id를 먼저 정한다
  const [id] = useState(() => (isNew ? crypto.randomUUID() : workId))
  const load = useCallback(async () => (isNew ? { draft: EMPTY, registered: '' } : await loadDraft(id)), [isNew, id])
  const { data, failed, retry } = useLoad(load)

  if (data === undefined) return <LoadNotice failed={failed} retry={retry} />
  if (data === null) return <EmptyState message="작품을 찾을 수 없습니다." to="/admin" action="작품 관리로" />
  return <WorkForm id={id} isNew={isNew} saved={data.draft} registered={data.registered} />
}
