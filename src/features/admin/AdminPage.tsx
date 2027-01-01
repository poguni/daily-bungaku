import { useParams } from 'react-router'
import { WorkEditor } from './WorkEditor.tsx'
import { WorkList } from './WorkList.tsx'

export default function AdminPage() {
  const { workId } = useParams()
  return <div className="pg adm">{workId ? <WorkEditor workId={workId} /> : <WorkList />}</div>
}
