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

export default function Sidebar() {
  const { isAdmin } = useAuth()
  const location = useLocation()

  const ordersPath  = isAdmin ? '/admin'    : '/dashboard'
  const ordersMatch = location.pathname.startsWith('/admin') ||
                      location.pathname.startsWith('/dashboard') ||
                      location.pathname.startsWith('/orders')
  const mpesaMatch  = location.pathname.startsWith('/mpesa')

  return (
    <aside className="w-56 flex-shrink-0 bg-white border-r border-gray-200 flex flex-col min-h-screen">

      {/* Branding */}
      <div className="px-5 py-5 border-b border-gray-100">
        <NavLink to={ordersPath} className="flex items-center gap-2.5">
          <img src={logo} alt="AfyaNzima" className="h-9 w-auto" />
          <div>
            <p className="font-extrabold text-brand text-sm leading-tight tracking-tight">AfyaNzima</p>
            <p className="text-[10px] font-semibold text-gray-400 leading-tight tracking-wide uppercase">Orders</p>
          </div>
        </NavLink>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {/* Orders */}
        <NavLink
          to={ordersPath}
          className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
            ordersMatch
              ? 'bg-brand-light text-brand'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <OrdersIcon active={ordersMatch} />
          Orders
        </NavLink>

        {/* M-Pesa */}
        <NavLink
          to="/mpesa"
          className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
            mpesaMatch
              ? 'bg-brand-light text-brand'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <MpesaIcon active={mpesaMatch} />
          M-Pesa
        </NavLink>
      </nav>

      {/* Footer spacer */}
      <div className="h-6" />
    </aside>
  )
}
