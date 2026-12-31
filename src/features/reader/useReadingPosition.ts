import { type RefObject, useLayoutEffect } from 'react'

/** 맨 위 문장이 이만큼은 보여야 읽는 중인 문장으로 본다 */
const VISIBLE = 24

/**
 * 읽던 문장을 기억하고, 다시 열면 그 문장으로 돌아간다.
 * 글꼴·글자 크기·화면 폭이 바뀌거나 해석을 펼쳐 글 높이가 달라져도 보던 문장을 제자리에 둔다.
 * 문장에는 data-sentence, 위쪽 도구 막대에는 data-tools가 있어야 한다.
 */
export function useReadingPosition(
  page: RefObject<HTMLElement | null>,
  initialId: string | null | undefined,
  onMove: (sentenceId: string) => void,
) {
  useLayoutEffect(() => {
    const box = page.current!
    const tools = box.querySelector('[data-tools]')!
    const sentences = [...box.querySelectorAll<HTMLElement>('[data-sentence]')]
    const topLine = () => Math.max(tools.getBoundingClientRect().bottom, box.getBoundingClientRect().top)

    let anchor: { element: HTMLElement; offset: number } | null = null
    const start = sentences.findIndex((s) => s.dataset.sentence === initialId)
    if (start > 0) anchor = { element: sentences[start], offset: 0 }

    let movedByCode = false
    const keepPlace = () => {
      if (!anchor) return
      const before = box.scrollTop
      box.scrollBy(0, anchor.element.getBoundingClientRect().top - topLine() - anchor.offset)
      if (box.scrollTop !== before) movedByCode = true
    }

    let timer = 0
    let unsaved: string | null = null
    const save = () => {
      clearTimeout(timer)
      if (unsaved) onMove(unsaved)
      unsaved = null
    }
    const handleScroll = () => {
      if (movedByCode) {
        movedByCode = false
        return
      }
      const line = topLine()
      const element = sentences.find((s) => s.getBoundingClientRect().bottom > line + VISIBLE) ?? sentences.at(-1)!
      anchor = box.scrollTop > 0 ? { element, offset: element.getBoundingClientRect().top - line } : null
      unsaved = element.dataset.sentence!
      clearTimeout(timer)
      timer = window.setTimeout(save, 300)
    }

    keepPlace()
    const observer = new ResizeObserver(keepPlace)
    observer.observe(tools)
    for (const sentence of sentences) observer.observe(sentence)
    box.addEventListener('scroll', handleScroll, { passive: true })
    document.addEventListener('visibilitychange', save)
    return () => {
      observer.disconnect()
      box.removeEventListener('scroll', handleScroll)
      document.removeEventListener('visibilitychange', save)
      save()
    }
    // 회차마다 화면을 새로 만들므로 처음 한 번만 준비한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
