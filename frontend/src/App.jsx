import React, { useState, useEffect, useRef, useContext, useCallback } from 'react';
import axios from 'axios';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import {
  ShoppingBag, Car, UtensilsCrossed, HeartPulse,
  GraduationCap, Clapperboard, CircleDollarSign,
  Wallet, CreditCard, Smartphone, Landmark,
  PlusCircle, PencilLine, Trash2, BarChart2,
  List, RefreshCw, TrendingUp, TrendingDown, Minus,
  LogOut, Moon, Sun, Search as SearchIcon, ChevronDown
} from 'lucide-react';
import { ThemeContext } from './ThemeContext';
import './App.css';

const API      = 'http://localhost:3003/expenses';
const AUTH_API = 'http://localhost:3003/auth';

const CATEGORIES    = ['Food', 'Transport', 'Shopping', 'Health', 'Education', 'Entertainment', 'Other'];
const PAYMENT_MODES = ['Cash', 'Card', 'UPI', 'NetBanking'];
const MONTHS        = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const CAT_ICONS = {
  Food:          <UtensilsCrossed size={20} />,
  Transport:     <Car size={20} />,
  Shopping:      <ShoppingBag size={20} />,
  Health:        <HeartPulse size={20} />,
  Education:     <GraduationCap size={20} />,
  Entertainment: <Clapperboard size={20} />,
  Other:         <CircleDollarSign size={20} />
};

const PAY_ICONS = {
  Cash:       <Wallet size={14} />,
  Card:       <CreditCard size={14} />,
  UPI:        <Smartphone size={14} />,
  NetBanking: <Landmark size={14} />
};

const CAT_COLORS = {
  Food: '#f97316', Transport: '#3b82f6', Shopping: '#ec4899',
  Health: '#10b981', Education: '#8b5cf6', Entertainment: '#f59e0b', Other: '#6b7280'
};

const emptyForm = {
  title: '', amount: '', category: '', paymentMode: '',
  date: '', note: '', isRecurring: false, recurringFrequency: 'None'
};

// ── Animated counter ───────────────────────────────────────
function useCountUp(target, duration = 800) {
  const [value, setValue] = useState(0);
  const prev = useRef(0);
  useEffect(() => {
    const start = prev.current;
    const diff  = target - start;
    if (diff === 0) return;
    const startTime = performance.now();
    const tick = now => {
      const elapsed  = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased    = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(start + diff * eased));
      if (progress < 1) requestAnimationFrame(tick);
      else prev.current = target;
    };
    requestAnimationFrame(tick);
  }, [target, duration]);
  return value;
}

// ── Trend badge ────────────────────────────────────────────
function TrendBadge({ current, previous }) {
  if (previous === 0 && current === 0) return null;
  if (previous === 0) return (
    <span className="trend-badge up"><TrendingUp size={12} /> New</span>
  );
  const pct = (((current - previous) / previous) * 100).toFixed(1);
  if (Math.abs(pct) < 0.1) return (
    <span className="trend-badge neutral"><Minus size={12} /> 0%</span>
  );
  return pct > 0
    ? <span className="trend-badge up"><TrendingUp size={12} /> +{pct}%</span>
    : <span className="trend-badge down"><TrendingDown size={12} /> {pct}%</span>;
}

// ── Login page ─────────────────────────────────────────────
function LoginPage({ onLogin }) {
  const { isDark } = useContext(ThemeContext);
  const [isSignUp, setIsSignUp] = useState(false);
  const [form, setForm]         = useState({ username: '', email: '', password: '' });
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const url = isSignUp ? `${AUTH_API}/signup` : `${AUTH_API}/login`;
      const res = await axios.post(url, form);
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('username', res.data.username);
      onLogin(res.data.token, res.data.username);
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`login-container ${isDark ? 'dark' : 'light'}`}>
      <div className="login-box">
        <h1><CircleDollarSign size={32} /> Expense Tracker</h1>
        <p>{isSignUp ? 'Create a new account' : 'Welcome back'}</p>

        {error && <div className="error-msg">{error}</div>}

        <form onSubmit={handleSubmit}>
          {isSignUp && (
            <input name="username" placeholder="Username"
              value={form.username} onChange={handleChange} required />
          )}
          <input name="email" type="email" placeholder="Email"
            value={form.email} onChange={handleChange} required />
          <input name="password" type="password" placeholder="Password"
            value={form.password} onChange={handleChange} required />
          <button type="submit" disabled={loading} className="login-btn">
            {loading ? 'Loading...' : isSignUp ? 'Sign Up' : 'Log In'}
          </button>
        </form>

        <p className="toggle-auth">
          {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
          <button type="button" onClick={() => { setIsSignUp(!isSignUp); setError(''); }}>
            {isSignUp ? 'Log In' : 'Sign Up'}
          </button>
        </p>
      </div>
    </div>
  );
}

// ── Main app ───────────────────────────────────────────────
function ExpenseTrackerApp({ token, username, onLogout }) {
  const { isDark, setIsDark } = useContext(ThemeContext);

  const [expenses, setExpenses]         = useState([]);
  const [loading, setLoading]           = useState(true);
  const [form, setForm]                 = useState(emptyForm);
  const [editId, setEditId]             = useState(null);
  const [filterCat, setFilterCat]       = useState('All');
  const [filterPayment, setFilterPayment] = useState('All');
  const [search, setSearch]             = useState('');
  const [searchOpen, setSearchOpen]     = useState(false);
  const [toast, setToast]               = useState('');
  const [activeTab, setActiveTab]       = useState('list');
  const [dateRange, setDateRange]       = useState('all');
  const [customFrom, setCustomFrom]     = useState('');
  const [customTo, setCustomTo]         = useState('');

  const showToast = msg => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // headers is stable — token never changes mid-session
  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(API, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setExpenses(res.data);
    } catch (err) {
      showToast('Error loading expenses');
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const handleChange = e => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm({ ...form, [e.target.name]: val });
  };

  const handleSubmit = async e => {
    e.preventDefault();
    const payload = {
      ...form,
      recurringFrequency: form.isRecurring ? form.recurringFrequency : 'None'
    };
    const headers = { Authorization: `Bearer ${token}` };
    try {
      if (editId) {
        await axios.put(`${API}/${editId}`, payload, { headers });
        showToast('✅ Updated!');
        setEditId(null);
      } else {
        await axios.post(API, payload, { headers });
        showToast('✅ Added!');
      }
      setForm(emptyForm);
      fetchExpenses();
    } catch (err) {
      showToast('Error saving expense');
    }
  };

  const handleEdit = exp => {
    setEditId(exp._id);
    setForm({
      title:              exp.title,
      amount:             exp.amount,
      category:           exp.category,
      paymentMode:        exp.paymentMode,
      date:               exp.date ? exp.date.slice(0, 10) : '',
      note:               exp.note || '',
      isRecurring:        exp.isRecurring || false,
      recurringFrequency: exp.recurringFrequency || 'None'
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async id => {
    const headers = { Authorization: `Bearer ${token}` };
    try {
      await axios.delete(`${API}/${id}`, { headers });
      showToast('🗑️ Deleted!');
      fetchExpenses();
    } catch (err) {
      showToast('Error deleting expense');
    }
  };

  // ── Date range filter ──────────────────────────────────
  const applyDateRange = exp => {
    const d   = new Date(exp.date);
    const now = new Date();
    if (dateRange === 'week') {
      const weekAgo = new Date();
      weekAgo.setDate(now.getDate() - 7);
      return d >= weekAgo;
    }
    if (dateRange === 'month') {
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }
    if (dateRange === 'custom' && customFrom && customTo) {
      return d >= new Date(customFrom) && d <= new Date(customTo + 'T23:59:59');
    }
    return true;
  };

  const filtered = expenses
    .filter(applyDateRange)
    .filter(e => filterCat     === 'All' || e.category    === filterCat)
    .filter(e => filterPayment === 'All' || e.paymentMode === filterPayment)
    .filter(e => e.title.toLowerCase().includes(search.toLowerCase()));

  // ── Derived values ─────────────────────────────────────
  const now = new Date();

  const thisMonthTotal = expenses
    .filter(e => {
      const d = new Date(e.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((s, e) => s + e.amount, 0);

  const lastMonthTotal = expenses
    .filter(e => {
      const d  = new Date(e.date);
      const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return d.getMonth() === lm.getMonth() && d.getFullYear() === lm.getFullYear();
    })
    .reduce((s, e) => s + e.amount, 0);

  const total          = expenses.reduce((s, e) => s + e.amount, 0);
  const animatedTotal  = useCountUp(total);
  const animatedThis   = useCountUp(thisMonthTotal);
  const recurringCount = expenses.filter(e => e.isRecurring).length;

  // ── Chart data ─────────────────────────────────────────
  const pieData = CATEGORIES
    .map(cat => ({
      name:  cat,
      value: expenses.filter(e => e.category === cat).reduce((s, e) => s + e.amount, 0)
    }))
    .filter(d => d.value > 0);

  const barData = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - (5 - i));
    const m = d.getMonth(), y = d.getFullYear();
    return {
      month:  MONTHS[m],
      amount: expenses
        .filter(e => { const ed = new Date(e.date); return ed.getMonth() === m && ed.getFullYear() === y; })
        .reduce((s, e) => s + e.amount, 0)
    };
  });

  // ── Render ─────────────────────────────────────────────
  return (
    <div className={`app ${isDark ? 'dark' : 'light'}`}>
      {toast && <div className="toast">{toast}</div>}

      {/* ── Header ── */}
      <header>
        <div className="header-content">
          <h1>
            <CircleDollarSign size={28} style={{ verticalAlign: 'middle', marginRight: '0.5rem' }} />
            Expense Tracker
          </h1>
          <div className="header-controls">
            <span className="username">👤 {username}</span>
            <button className="theme-toggle" onClick={() => setIsDark(!isDark)} title="Toggle theme">
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="logout-btn" onClick={onLogout}>
              <LogOut size={16} /> Logout
            </button>
          </div>
        </div>

        <div className="header-stats">
          <div className="hs">
            <span className="hs-label">Total</span>
            <span className="hs-value">₹{animatedTotal.toLocaleString()}</span>
          </div>
          <div className="hs">
            <span className="hs-label">This Month</span>
            <span className="hs-value small">
              ₹{animatedThis.toLocaleString()}
              <TrendBadge current={thisMonthTotal} previous={lastMonthTotal} />
            </span>
          </div>
          <div className="hs">
            <span className="hs-label">Recurring</span>
            <span className="hs-value small"><RefreshCw size={14} /> {recurringCount}</span>
          </div>
        </div>
      </header>

      {/* ── Summary cards ── */}
      <div className="summary-grid">
        {CATEGORIES.slice(0, 4).map(cat => {
          const catTotal = expenses
            .filter(e => e.category === cat)
            .reduce((s, e) => s + e.amount, 0);
          const lastCatTotal = expenses
            .filter(e => {
              const d  = new Date(e.date);
              const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
              return e.category === cat && d.getMonth() === lm.getMonth() && d.getFullYear() === lm.getFullYear();
            })
            .reduce((s, e) => s + e.amount, 0);
          const thisCatTotal = expenses
            .filter(e => {
              const d = new Date(e.date);
              return e.category === cat && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
            })
            .reduce((s, e) => s + e.amount, 0);

          return (
            <div className="summary-card" key={cat} style={{ borderColor: CAT_COLORS[cat] }}>
              <span className="s-icon" style={{ color: CAT_COLORS[cat] }}>{CAT_ICONS[cat]}</span>
              <span className="s-label">{cat}</span>
              <span className="s-value">₹{catTotal.toLocaleString()}</span>
              <TrendBadge current={thisCatTotal} previous={lastCatTotal} />
            </div>
          );
        })}
      </div>

      {/* ── Add / Edit form ── */}
      <section className="form-section">
        <h2>
          <PlusCircle size={18} style={{ verticalAlign: 'middle', marginRight: '0.5rem' }} />
          {editId ? 'Edit Expense' : 'Add Expense'}
        </h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <input name="title" placeholder="Expense Title"
              value={form.title} onChange={handleChange} required />
            <input name="amount" type="number" placeholder="Amount (₹)"
              value={form.amount} onChange={handleChange} required />
            <select name="category" value={form.category} onChange={handleChange} required>
              <option value="">Select Category</option>
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
            <select name="paymentMode" value={form.paymentMode} onChange={handleChange} required>
              <option value="">Payment Mode</option>
              {PAYMENT_MODES.map(p => <option key={p}>{p}</option>)}
            </select>
            <input name="date" type="date" value={form.date} onChange={handleChange} />
            <input name="note" placeholder="Note (optional)" value={form.note} onChange={handleChange} />
          </div>

          <div className="recurring-row">
            <label className="toggle-label">
              <input type="checkbox" name="isRecurring"
                checked={form.isRecurring} onChange={handleChange} />
              <span className="toggle-slider" />
              <span className="toggle-text">
                <RefreshCw size={14} style={{ marginRight: '0.4rem' }} />Recurring
              </span>
            </label>
            {form.isRecurring && (
              <select name="recurringFrequency" value={form.recurringFrequency}
                onChange={handleChange} className="freq-select">
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
                <option value="Monthly">Monthly</option>
              </select>
            )}
          </div>

          <div className="form-actions">
            <button type="submit" className="btn-primary">
              {editId ? 'Update' : 'Add'}
            </button>
            {editId && (
              <button type="button" className="btn-cancel"
                onClick={() => { setEditId(null); setForm(emptyForm); }}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      {/* ── Tabs ── */}
      <div className="tabs">
        <button className={activeTab === 'list' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('list')}>
          <List size={15} style={{ marginRight: '0.4rem' }} />Expenses
        </button>
        <button className={activeTab === 'charts' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('charts')}>
          <BarChart2 size={15} style={{ marginRight: '0.4rem' }} />Charts
        </button>
      </div>

      {/* ── Expenses list ── */}
      {activeTab === 'list' && (
        <section className="list-section">

          {/* Date range */}
          <div className="date-range-bar">
            {['all', 'week', 'month', 'custom'].map(r => (
              <button key={r}
                className={`range-btn ${dateRange === r ? 'active' : ''}`}
                onClick={() => setDateRange(r)}>
                {r === 'all' ? 'All' : r === 'week' ? 'Week' : r === 'month' ? 'Month' : 'Custom'}
              </button>
            ))}
            {dateRange === 'custom' && (
              <div className="custom-range">
                <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} />
                <span>to</span>
                <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} />
              </div>
            )}
          </div>

          {/* Search + filter dropdown */}
          <div className="advanced-search">
            <div className="search-box">
              <SearchIcon size={16} />
              <input placeholder="Search by title..."
                value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <button className="filter-dropdown" onClick={() => setSearchOpen(!searchOpen)}>
              <ChevronDown size={14} /> Filters
            </button>
            {searchOpen && (
              <div className="filter-dropdown-menu">
                <div className="filter-group">
                  <h4>Category</h4>
                  {['All', ...CATEGORIES].map(c => (
                    <button key={c}
                      className={filterCat === c ? 'active' : ''}
                      onClick={() => setFilterCat(c)}>
                      {c !== 'All' && <span style={{ marginRight: '0.3rem' }}>{CAT_ICONS[c]}</span>}{c}
                    </button>
                  ))}
                </div>
                <div className="filter-group">
                  <h4>Payment Mode</h4>
                  {['All', ...PAYMENT_MODES].map(p => (
                    <button key={p}
                      className={filterPayment === p ? 'active' : ''}
                      onClick={() => setFilterPayment(p)}>
                      {p !== 'All' && <span style={{ marginRight: '0.3rem' }}>{PAY_ICONS[p]}</span>}{p}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Expense cards */}
          {loading ? (
            <p className="empty">Loading expenses...</p>
          ) : filtered.length === 0 ? (
            <p className="empty">No expenses found.</p>
          ) : (
            filtered.map(exp => (
              <div className="card" key={exp._id}
                style={{ borderLeftColor: CAT_COLORS[exp.category] }}>
                <div className="card-left">
                  <span className="cat-icon" style={{ color: CAT_COLORS[exp.category] }}>
                    {CAT_ICONS[exp.category]}
                  </span>
                  <div>
                    <p className="exp-title">
                      {exp.title}
                      {exp.isRecurring && (
                        <span className="recurring-badge">
                          <RefreshCw size={10} /> {exp.recurringFrequency}
                        </span>
                      )}
                    </p>
                    <p className="exp-meta">
                      <span className="meta-chip">{exp.category}</span>
                      <span className="meta-chip">{exp.paymentMode}</span>
                      <span className="meta-chip">{new Date(exp.date).toLocaleDateString()}</span>
                    </p>
                    {exp.note && <p className="exp-note">{exp.note}</p>}
                  </div>
                </div>
                <div className="card-right">
                  <span className="amount">₹{exp.amount.toLocaleString()}</span>
                  <button className="edit-btn" onClick={() => handleEdit(exp)}>
                    <PencilLine size={15} />
                  </button>
                  <button className="del-btn" onClick={() => handleDelete(exp._id)}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* ── Charts ── */}
      {activeTab === 'charts' && (
        <section className="charts-section">
          <div className="charts-grid">

            <div className="chart-card">
              <h3>Category Breakdown</h3>
              {pieData.length === 0 ? (
                <p className="empty">No data yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name"
                      cx="50%" cy="50%" outerRadius={100}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                      {pieData.map(entry => (
                        <Cell key={entry.name} fill={CAT_COLORS[entry.name]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={v => `₹${v.toLocaleString()}`} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Monthly Trend</h3>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#2a2a4a' : '#ddd'} />
                  <XAxis dataKey="month" stroke={isDark ? '#aaa' : '#666'} />
                  <YAxis stroke={isDark ? '#aaa' : '#666'} tickFormatter={v => `₹${v}`} />
                  <Tooltip formatter={v => `₹${v.toLocaleString()}`} />
                  <Bar dataKey="amount" name="Spent" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

          </div>

          <div className="chart-card breakdown">
            <h3>Summary</h3>
            <table>
              <thead>
                <tr><th>Category</th><th>Count</th><th>Total</th><th>Share</th></tr>
              </thead>
              <tbody>
                {CATEGORIES.map(cat => {
                  const catExp   = expenses.filter(e => e.category === cat);
                  const catTotal = catExp.reduce((s, e) => s + e.amount, 0);
                  const pct      = total > 0 ? ((catTotal / total) * 100).toFixed(1) : 0;
                  return (
                    <tr key={cat}>
                      <td>
                        <span style={{ marginRight: '0.5rem', color: CAT_COLORS[cat] }}>
                          {CAT_ICONS[cat]}
                        </span>{cat}
                      </td>
                      <td>{catExp.length}</td>
                      <td>₹{catTotal.toLocaleString()}</td>
                      <td>
                        <div className="pct-bar">
                          <div className="pct-fill"
                            style={{ width: `${pct}%`, background: CAT_COLORS[cat] }} />
                          <span>{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

    </div>
  );
}

// ── Root wrapper ───────────────────────────────────────────
export default function App() {
  const [token, setToken]       = useState(() => localStorage.getItem('token'));
  const [username, setUsername] = useState(() => localStorage.getItem('username'));

  const handleLogin = (newToken, newUsername) => {
    setToken(newToken);
    setUsername(newUsername);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    setToken(null);
    setUsername(null);
  };

  return token ? (
    <ExpenseTrackerApp token={token} username={username} onLogout={handleLogout} />
  ) : (
    <LoginPage onLogin={handleLogin} />
  );
}