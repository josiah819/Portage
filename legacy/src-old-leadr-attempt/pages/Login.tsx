import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { TreePine, Eye, EyeOff, ArrowRight, Loader } from 'lucide-react'
import { useStore } from '../store'
import { MOCK_USERS } from '../data/mockData'
import toast from 'react-hot-toast'

export function Login() {
  const navigate = useNavigate()
  const { login } = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [demoOpen, setDemoOpen] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    // Simulate network delay
    await new Promise((r) => setTimeout(r, 900))

    const user = MOCK_USERS.find((u) => u.email === email && u.isActive)
    if (user) {
      login(user)
      toast.success(`Welcome back, ${user.name.split(' ')[0]}! 🎉`)
      navigate('/dashboard')
    } else {
      toast.error('Invalid email or password. Try a demo account below.')
    }
    setLoading(false)
  }

  const loginAs = async (userId: string) => {
    setLoading(true)
    await new Promise((r) => setTimeout(r, 600))
    const user = MOCK_USERS.find((u) => u.id === userId)
    if (user) {
      login(user)
      toast.success(`Signed in as ${user.name.split(' ')[0]}`)
      navigate('/dashboard')
    }
    setLoading(false)
  }

  const demoAccounts = [
    { id: 'u1', label: 'David Chen', role: 'Executive Director', badge: 'Super Admin' },
    { id: 'u2', label: 'Sarah Mitchell', role: 'Director of Programming', badge: 'Manager' },
    { id: 'u6', label: 'Noah Williams', role: 'Programming Coordinator', badge: 'Staff' },
    { id: 'u9', label: 'Grace Anderson', role: 'HR & Administration', badge: 'Admin' },
  ]

  return (
    <div className="min-h-screen flex bg-slate-950 overflow-hidden">
      {/* Left Panel — Brand */}
      <div className="hidden lg:flex flex-col flex-1 relative overflow-hidden p-12">
        {/* Background */}
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-950 to-brand-950" />
        <div className="absolute inset-0 opacity-30" style={{
          backgroundImage: `radial-gradient(circle at 20% 50%, rgba(30,204,120,0.15) 0%, transparent 50%),
                           radial-gradient(circle at 80% 20%, rgba(99,102,241,0.1) 0%, transparent 40%)`
        }} />

        {/* Floating Circles */}
        {[...Array(6)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full border border-brand-500/10"
            style={{
              width: 200 + i * 120,
              height: 200 + i * 120,
              left: '20%',
              top: '30%',
              transform: 'translate(-50%, -50%)',
            }}
            animate={{ rotate: 360 }}
            transition={{ duration: 20 + i * 5, repeat: Infinity, ease: 'linear' }}
          />
        ))}

        <div className="relative z-10 flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-600 flex items-center justify-center shadow-glow-brand">
              <TreePine size={20} className="text-slate-950" />
            </div>
            <div>
              <div className="text-xl font-bold text-white">LeadrMW</div>
              <div className="text-xs text-slate-500">Muskoka Woods</div>
            </div>
          </div>

          {/* Hero text */}
          <div className="mt-auto mb-auto pt-24">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.8 }}
            >
              <h1 className="text-5xl font-bold text-white leading-tight">
                Develop your people.{' '}
                <span className="gradient-text">Grow your mission.</span>
              </h1>
              <p className="mt-6 text-xl text-slate-400 leading-relaxed max-w-md">
                The people development platform built for Muskoka Woods — where servant
                leadership meets extraordinary impact.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.6 }}
              className="mt-12 grid grid-cols-3 gap-6"
            >
              {[
                { value: '10+', label: 'Staff Members' },
                { value: '100%', label: 'Mission Focused' },
                { value: '∞', label: 'Impact' },
              ].map((stat) => (
                <div key={stat.label} className="glass rounded-2xl p-4 text-center">
                  <div className="text-2xl font-bold gradient-text">{stat.value}</div>
                  <div className="text-xs text-slate-500 mt-1">{stat.label}</div>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Quote */}
          <motion.blockquote
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
            className="text-sm text-slate-500 italic border-l-2 border-brand-500/30 pl-4"
          >
            "Before you are a leader, success is all about growing yourself. When you become
            a leader, success is all about growing others."
            <span className="block mt-1 text-slate-600 not-italic">— Jack Welch</span>
          </motion.blockquote>
        </div>
      </div>

      {/* Right Panel — Login Form */}
      <div className="w-full lg:w-[480px] flex flex-col items-center justify-center p-8 lg:p-12 relative bg-slate-900"
        style={{ paddingTop: 'max(2rem, env(safe-area-inset-top))' }}
      >
        {/* Mobile Logo */}
        <div className="lg:hidden flex items-center gap-3 mb-10">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-600 flex items-center justify-center">
            <TreePine size={20} className="text-slate-950" />
          </div>
          <div className="text-xl font-bold text-white">LeadrMW</div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-sm"
        >
          <h2 className="text-2xl font-bold text-slate-100">Welcome back</h2>
          <p className="text-slate-400 text-sm mt-1">Sign in to your LeadrMW account</p>

          <form onSubmit={handleLogin} className="mt-8 space-y-4">
            <div>
              <label className="label">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@muskokawoods.com"
                className="input"
                required
              />
            </div>

            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full justify-center py-3"
            >
              {loading ? (
                <Loader size={16} className="animate-spin" />
              ) : (
                <>Sign In <ArrowRight size={16} /></>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-3 my-6">
            <div className="flex-1 h-px bg-slate-800" />
            <span className="text-xs text-slate-600">or try a demo</span>
            <div className="flex-1 h-px bg-slate-800" />
          </div>

          {/* Demo Accounts */}
          <button
            onClick={() => setDemoOpen((v) => !v)}
            className="w-full text-left"
          >
            <div className="card p-4 hover:border-slate-700 cursor-pointer transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-300">Demo Accounts</span>
                <span className="text-xs text-brand-400">{demoOpen ? 'Hide' : 'Show'}</span>
              </div>
            </div>
          </button>

          {demoOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-2 space-y-2 overflow-hidden"
            >
              {demoAccounts.map((acc) => (
                <button
                  key={acc.id}
                  onClick={() => loginAs(acc.id)}
                  disabled={loading}
                  className="w-full flex items-center gap-3 p-3 rounded-xl bg-slate-800/50 hover:bg-slate-800 border border-slate-700/50 hover:border-slate-600 transition-all text-left group"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-600 to-brand-700 flex items-center justify-center text-xs font-bold text-slate-950 flex-shrink-0">
                    {acc.label.split(' ').map((n) => n[0]).join('')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-slate-200">{acc.label}</div>
                    <div className="text-xs text-slate-500">{acc.role}</div>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    acc.badge === 'Super Admin' ? 'bg-purple-500/20 text-purple-400' :
                    acc.badge === 'Admin' ? 'bg-amber-500/20 text-amber-400' :
                    acc.badge === 'Manager' ? 'bg-blue-500/20 text-blue-400' :
                    'bg-brand-500/20 text-brand-400'
                  }`}>
                    {acc.badge}
                  </span>
                </button>
              ))}
            </motion.div>
          )}

          <p className="mt-6 text-center text-xs text-slate-600">
            Muskoka Woods Staff Portal • LeadrMW v1.0
          </p>
        </motion.div>
      </div>
    </div>
  )
}
