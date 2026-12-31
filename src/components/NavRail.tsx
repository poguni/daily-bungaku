import { Link, NavLink } from 'react-router'

const MENU = [
  { to: '/', label: '홈', icon: 'M4 5C7 4 10 4.500 12 6.500C14 4.500 17 4 20 5V18C17 17 14 17.500 12 19.500C10 17.500 7 17 4 18ZM12 6.500V19.500' },
  { to: '/library', label: '서재', icon: 'M4 4H8V20H4ZM10 4H14V20H10ZM16 5L19.500 4L22 19L18.500 20Z' },
  { to: '/review', label: '복습', icon: 'M7 7H20V20H7ZM4 16V4H16' },
  { to: '/settings', label: '설정', icon: 'M4 7H20M4 12H20M4 17H20M9 5V9M16 10V14M7 15V19' },
]

export function NavRail() {
  return (
    <nav className="rail" aria-label="주 메뉴">
      <Link className="logo" to="/" aria-label="하루한쪽 일본문학 홈">
        <b>하루한쪽</b>
        <span>일본문학</span>
      </Link>
      <div className="nvs">
        {MENU.map(({ to, label, icon }) => (
          <NavLink key={to} className="nv" to={to} end={to === '/'}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={icon} />
            </svg>
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
