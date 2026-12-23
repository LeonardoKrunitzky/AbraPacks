'use client';

import { useEffect, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';

export function LegalFooter() {
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [modalOpen]);

  return (
    <>
      <footer className="legal-footer" role="contentinfo" aria-label="Aviso legal e direitos autorais">
        <div className="legal-footer-top">
          <span className="legal-badge">
            <ShieldAlert size={13} />
            <span>Projeto de Fã • Não Oficial • Sem Fins Lucrativos</span>
          </span>
          <button
            type="button"
            className="legal-more-btn"
            onClick={() => setModalOpen(true)}
          >
            Ler Aviso Legal Completo (PT / EN)
          </button>
        </div>

        <p className="legal-footer-text">
          Este é um simulador independente feito de fã para fãs, apenas para fins educacionais e de
          entretenimento, sem monetização ou venda real de produtos. Este projeto{' '}
          <strong>não é afiliado, endossado, patrocinado ou aprovado</strong> pela Nintendo Co., Ltd.,
          The Pokémon Company, Creatures Inc. ou GAME FREAK Inc. Pokémon, Pokémon Trading Card Game
          e todos os nomes, personagens, artes e marcas associadas são propriedade intelectual e marcas
          registradas de seus respectivos proprietários (© Pokémon / Nintendo / Creatures / GAME FREAK).
        </p>

        <p className="legal-footer-text legal-footer-text--en">
          Unofficial, non-commercial fan project. Not affiliated with, endorsed, sponsored, or approved
          by Nintendo, The Pokémon Company, Creatures Inc., or GAME FREAK Inc. All trademarks, card
          artwork, and copyrights belong to their respective owners. Card data via TCGdex public API;
          currency rates via Frankfurter v2.
        </p>
      </footer>

      {modalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Aviso Legal e Direitos Autorais"
        >
          <div className="legal-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close-btn"
              onClick={() => setModalOpen(false)}
              aria-label="Fechar aviso legal"
            >
              <X size={20} />
            </button>

            <div className="legal-modal-header">
              <span className="legal-badge">
                <ShieldAlert size={14} />
                <span>Aviso Legal / Legal Disclaimer</span>
              </span>
              <h2>Direitos Autorais e Isenção de Afiliação</h2>
            </div>

            <div className="legal-modal-body">
              <section className="legal-section">
                <h3>Português (PT-BR)</h3>
                <p>
                  O <strong>AbraPacks</strong> é um projeto independente e não oficial desenvolvido por
                  fã, exclusivamente para fins de estudo, portfólio e entretenimento, sem qualquer fim
                  comercial, anúncios pagos, microtransações ou comercialização real de cartas.
                </p>
                <p>
                  Este aplicativo <strong>não possui qualquer vínculo, afiliação, patrocínio, parceria
                  ou aprovação</strong> da Nintendo Co., Ltd., The Pokémon Company, The Pokémon Company
                  International, Creatures Inc. ou GAME FREAK Inc.
                </p>
                <p>
                  <strong>Pokémon</strong>, <strong>Pokémon TCG</strong>, nomes de personagens,
                  ilustrações, símbolos de coleções e demais elementos visuais são marcas registradas e
                  direitos autorais exclusivos de seus respectivos detentores (© Nintendo / Creatures
                  Inc. / GAME FREAK Inc. / The Pokémon Company). Os dados e imagens são exibidos
                  exclusivamente por meio da API pública comunitária <strong>TCGdex</strong>, e as
                  cotações de câmbio são fornecidas pela API pública <strong>Frankfurter v2</strong>{' '}
                  apenas como referência informativa.
                </p>
                <p>
                  Caso qualquer titular de direitos autorais ou marca registrada deseje a remoção
                  imediata de qualquer conteúdo ou deste projeto, o pedido será prontamente atendido.
                </p>
              </section>

              <section className="legal-section">
                <h3>English (EN)</h3>
                <p>
                  <strong>AbraPacks</strong> is an unofficial, non-commercial, fan-made simulator built
                  strictly for educational, portfolio, and entertainment purposes. No real cards are
                  sold, no monetary transactions occur, and no profit is generated from this project.
                </p>
                <p>
                  This project is <strong>not affiliated with, endorsed, sponsored, or specifically
                  approved</strong> by Nintendo Co., Ltd., The Pokémon Company, The Pokémon Company
                  International, Creatures Inc., or GAME FREAK Inc.
                </p>
                <p>
                  All Pokémon names, logos, card images, and related intellectual property are
                  trademarks and copyrights of their respective owners (© Pokémon / Nintendo /
                  Creatures Inc. / GAME FREAK Inc.). Card metadata and imagery are loaded via the public{' '}
                  <strong>TCGdex</strong> API, and informational exchange rates are provided by the
                  public <strong>Frankfurter v2</strong> API.
                </p>
                <p>
                  If you are a rights holder and would like any content or this application removed,
                  please contact the repository owner and it will be taken down promptly.
                </p>
              </section>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
