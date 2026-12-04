import { Component } from 'react'
import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/**
 * (v29) شبكة أمان ضد الشاشة البيضاء: أي خطأ في العرض (render أو effect)
 * من غير ErrorBoundary بيفكّ شجرة React كلها وبيسيب المستخدم على شاشة
 * بيضا فاضية مبتتغيرش أبداً. الـ boundary ده بيحوّل أي خطأ زي ده لشاشة
 * عربي واضحة بزر إعادة تحميل — التطبيق مبيفضلش أبيض تاني.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error)
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            padding: 24,
            textAlign: 'center',
            direction: 'rtl',
            background: '#F4F6F8',
            color: '#0f172a',
            fontFamily: 'inherit',
          }}
        >
          <div style={{ fontSize: 48 }}>😕</div>
          <h2 style={{ margin: 0 }}>حصلت مشكلة في العرض</h2>
          <p style={{ margin: 0, color: '#475569' }}>
            التطبيق وقف فجأة — دوس الزرار تحت عشان يرجع يشتغل تاني.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              background: '#0f172a',
              color: '#fff',
              border: 'none',
              borderRadius: 12,
              padding: '12px 24px',
              fontSize: 16,
              fontWeight: 700,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            إعادة تحميل التطبيق 🔄
          </button>
          <p style={{ margin: 0, fontSize: 12, color: '#94a3b8', wordBreak: 'break-word' }}>
            {this.state.error.message}
          </p>
        </div>
      )
    }
    return this.props.children
  }
}
