import { useEffect, useState } from 'react'
import { NightScene } from './NightScene.tsx'
import { PondScene } from './PondScene.tsx'
import { useTheme } from './themes.ts'

let trainArrived = false

// 홈과 완료 화면의 풍경. 기차는 앱을 연 뒤 한 번만 들어온다.
export function SceneArt() {
  const theme = useTheme()
  const [animateTrain] = useState(!trainArrived)
  useEffect(() => {
    trainArrived = true
  }, [])
  return theme === 'pond' ? <PondScene /> : <NightScene animateTrain={animateTrain} />
}
