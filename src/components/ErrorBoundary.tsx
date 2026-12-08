import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error?.message || 'Erro inesperado' };
  }

  componentDidCatch(error: Error) {
    console.error('Studio ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E5DFD5] p-8 space-y-4">
            <h1 className="font-editorial text-3xl text-[#141413]">
              Atelier Reverie — Interrupção de Sessão
            </h1>
            <p className="text-sm text-[#5C564F] leading-relaxed">
              Ocorreu um erro ao processar o pedido. Se estiver relacionado com permissões da base de dados ou ligação, recarregue o estúdio.
            </p>
            <pre className="text-xs font-mono bg-[#FAF8F5] border border-[#E5DFD5] p-3 overflow-x-auto text-[#141413]">
              {this.state.errorMessage.slice(0, 320)}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-sm font-medium hover:bg-[#2A2927] transition-colors cursor-pointer"
            >
              Recarregar Estúdio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
