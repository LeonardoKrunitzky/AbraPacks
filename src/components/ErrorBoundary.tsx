'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  onResetVault?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado ao renderizar a coleção.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('AbraPacks ErrorBoundary caught error:', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="empty-binder" role="alert">
          <ShieldAlert size={40} color="#f87171" />
          <h3>Ocorreu um erro ao exibir sua coleção</h3>
          <p>{this.state.errorMessage}</p>
          <div className="stack-actions">
            <button
              type="button"
              className="primary-action-btn"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            >
              <RotateCcw size={15} />
              <span>Tentar Novamente</span>
            </button>
            {this.props.onResetVault && (
              <button
                type="button"
                className="danger-btn"
                onClick={() => {
                  this.props.onResetVault?.();
                  this.setState({ hasError: false, errorMessage: '' });
                }}
              >
                <span>Limpar Dados Salvos</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
