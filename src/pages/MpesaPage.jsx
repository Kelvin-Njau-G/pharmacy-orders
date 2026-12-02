import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import MpesaIssuesModal from '../components/MpesaIssuesModal'

export default function MpesaPage() {
  const { profile, user } = useAuth()
  const [mpesaIssuesOpen, setMpesaIssuesOpen] = useState(false)

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">

      {/* Page header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-xl font-extrabold text-gray-900">M-Pesa</h1>
          <p className="text-sm text-gray-400 mt-0.5 font-medium">{profile?.pharmacy_location}</p>
        </div>

        {/* Report an issue */}
        <button
          onClick={() => setMpesaIssuesOpen(true)}
          className="inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-600
            text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors border border-gray-200
            hover:border-gray-300"
        >
          <svg className="w-3.5 h-3.5 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
          M-Pesa Issue
        </button>
      </div>

      {/* Coming soon — payments feature placeholder */}
      <div className="bg-white rounded-2xl border border-gray-200 px-8 py-16 text-center">
        <div className="w-14 h-14 rounded-2xl bg-green-50 flex items-center justify-center mx-auto mb-4">
          <svg className="w-7 h-7 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
        </div>
        <h2 className="text-base font-extrabold text-gray-800 mb-2">M-Pesa payments</h2>
        <p className="text-sm text-gray-400 font-medium max-w-xs mx-auto">
          STK Push and transaction history will appear here. Coming soon.
        </p>
      </div>

      {/* M-Pesa Issue modal */}
      {mpesaIssuesOpen && profile && (
        <MpesaIssuesModal
          profile={profile}
          userEmail={user?.email}
          onClose={() => setMpesaIssuesOpen(false)}
        />
      )}
    </div>
  )
}
