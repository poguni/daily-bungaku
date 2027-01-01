import { useEffect, useState } from 'react'

/** 화면을 열 때 한 번 불러온다. load는 바뀌지 않는 함수여야 한다 */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<{ data?: T; failed?: true }>({})
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    let active = true
    load().then(
      (data) => active && setState({ data }),
      () => active && setState({ failed: true }),
    )
    return () => {
      active = false
    }
  }, [load, turn])
  return {
    ...state,
    retry: () => {
      setState({})
      setTurn(turn + 1)
    },
  }
}
