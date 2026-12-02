import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import logo from '../assets/afyanzima-icon.png'

const OrdersIcon = ({ active }) => (
  <svg className={`w-5 h-5 flex-shrink-0 ${active ? 'text-brand' : 'text-gray-400 group-hover:text-gray-600'}`}
    fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
  </svg>
)

const MpesaIcon = ({ active }) => (
  <svg className={`w-5 h-5 flex-shrink-0 ${active ? 'text-brand' : 'text-gray-400 group-hover:text-gray-600'}`}
    fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
  </svg>
)

export default function Sidebar({ collapsed, onToggle }) {
  const { isAdmin } = useAuth()
  const location    = useLocation()

  const ordersPath  = isAdmin ? '/admin'    : '/dashboard'
  const ordersMatch = location.pathname.startsWith('/admin') ||
                      location.pathname.startsWith('/dashboard') ||
                      location.pathname.startsWith('/orders')
  const mpesaMatch  = location.pathname.startsWith('/mpesa')

  const linkBase = `group flex items-center rounded-xl text-sm font-semibold transition-colors
    ${collapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3 py-2.5'}`
  const linkActive   = 'bg-brand-light text-brand'
  const linkInactive = 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'

  return (
    <aside className={`flex-shrink-0 bg-white border-r border-gray-200 flex flex-col min-h-screen
      overflow-hidden transition-[width] duration-200 ease-in-out
      ${collapsed ? 'w-14' : 'w-56'}`}>

      {/* Branding */}
      <div className={`border-b border-gray-100 flex items-center
        ${collapsed ? 'justify-center px-0 py-5' : 'px-5 py-5'}`}>
        <NavLink to={ordersPath}
          className={`flex items-center ${collapsed ? 'justify-center' : 'gap-2.5'}`}>
          <img src={logo} alt="AfyaNzima" className="h-9 w-auto flex-shrink-0" />
          {!collapsed && (
            <div>
              <p className="font-extrabold text-brand text-sm leading-tight tracking-tight">AfyaNzima</p>
              <p className="text-[10px] font-semibold text-gray-400 leading-tight tracking-wide uppercase">Orders</p>
            </div>
          )}
        </NavLink>
      </div>

      {/* Navigation */}
      <nav className={`pt-4 pb-2 space-y-1 ${collapsed ? 'px-1.5' : 'px-3'}`}>
        <NavLink to={ordersPath} title={collapsed ? 'Orders' : undefined}
          className={`${linkBase} ${ordersMatch ? linkActive : linkInactive}`}>
          <OrdersIcon active={ordersMatch} />
          {!collapsed && 'Orders'}
        </NavLink>

        <NavLink to="/mpesa" title={collapsed ? 'M-Pesa' : undefined}
          className={`${linkBase} ${mpesaMatch ? linkActive : linkInactive}`}>
          <MpesaIcon active={mpesaMatch} />
          {!collapsed && 'M-Pesa'}
        </NavLink>
      </nav>

      {/* Collapse toggle — sits directly below the nav items so it's always visible */}
      <div className={`pb-4 ${collapsed ? 'px-1.5' : 'px-3'}`}>
        <button
          onClick={onToggle}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`flex items-center rounded-xl text-gray-400 hover:bg-gray-50
            hover:text-gray-600 transition-colors w-full
            ${collapsed ? 'justify-center py-2.5 px-0' : 'gap-2 px-3 py-2'}`}>
          {/* Double-chevron: points left (collapse) in expanded mode, right (expand) in collapsed */}
          <svg
            className={`w-3.5 h-3.5 flex-shrink-0 transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`}
            fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M11 19l-7-7 7-7M18 19l-7-7 7-7" />
          </svg>
          {!collapsed && (
            <span className="text-[11px] font-semibold">Collapse</span>
          )}
        </button>
      </div>

      {/* Spacer — pushes nothing to the bottom; keeps the layout clean */}
      <div className="flex-1" />
    </aside>
  )
}
