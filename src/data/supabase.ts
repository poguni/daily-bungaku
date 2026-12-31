import { createClient } from '@supabase/supabase-js'

// 값이 없으면 createClient가 오류를 내므로, 설정이 빠진 채로는 시험과 배포가 통과하지 않는다.
// 로그인 저장 이름은 기본값을 쓴다. 같은 도메인의 다른 일본어 앱과 로그인을 함께 쓰기 위해서다.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)
