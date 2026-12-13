// src/App.jsx
import { useState } from 'react'
import SubscriptionGate from './components/SubscriptionGate'
import AdminDashboard from './components/AdminDashboard'
import AgriScanApp from './components/AgriScanApp'
import { useAuth } from './hooks/useAuth'

export default function App() {
  const { profile, subscription, incrementScan } = useAuth()
  const [view, setView] = useState('app')

  return (
    <div className="min-h-screen bg-stone-50">
      <header className="flex justify-between items-center px-4 py-3 border-b bg-white">
        <span className="font-bold text-green-800">🌿 AgriScan AI</span>
        {profile?.is_admin && (
          <button onClick={() => setView(view === 'app' ? 'admin' : 'app')}
            className="text-sm border rounded-full px-3 py-1">
            {view === 'app' ? 'Espace admin' : "Voir l'app"}
          </button>
        )}
      </header>

      {view === 'admin' && profile?.is_admin ? (
        <AdminDashboard />
      ) : (
        <SubscriptionGate>
          <AgriScanApp freeLeft={profile?.is_admin ? null : subscription?.freeLeft} onScanUsed={incrementScan} />
        </SubscriptionGate>
      )}
    </div>
  )
}
