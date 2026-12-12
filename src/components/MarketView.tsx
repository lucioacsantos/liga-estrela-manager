import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Check, Search, ShoppingBag, Star, X } from 'lucide-react';
import { GameState, Player, Position } from '../types/game';
import { formatMoney, POSITION_COLORS, TRAIT_INFO } from '../data/animeTraits';
import { AnimePortrait } from './AnimePortrait';

interface MarketViewProps {
  gameState: GameState;
  onUpdateState: (updater: (draft: GameState) => void) => void;
}

export const MarketView: React.FC<MarketViewProps> = ({ gameState, onUpdateState }) => {
  const userClub = gameState.clubs[gameState.userClubId];
  const [tab, setTab] = useState<'BUY' | 'SELL' | 'OFFERS'>('BUY');
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<Position | 'ALL'>('ALL');
  const [freeAgentsOnly, setFreeAgentsOnly] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const marketPlayers = useMemo(() => {
    return Object.values(gameState.players)
      .filter((p) => {
        if (p.clubId === userClub.id) return false;
        if (freeAgentsOnly && p.clubId !== null) return false;
        if (posFilter !== 'ALL' && p.position !== posFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          const matchName = p.name.toLowerCase().includes(q) || (p.nickname || '').toLowerCase().includes(q);
          if (!matchName) return false;
        }
        return true;
      })
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 60);
  }, [gameState.players, userClub.id, freeAgentsOnly, posFilter, search]);

  const userSquad = Object.values(gameState.players)
    .filter((p) => p.clubId === userClub.id)
    .sort((a, b) => b.value - a.value);

  const pendingOffers = gameState.incomingOffers.filter((o) => o.status === 'PENDING');

  const buyPlayer = (p: Player) => {
    // Free agents cost a small signing bonus (20% of value); club players cost 115% of market value
    const cost = p.clubId === null ? Math.round(p.value * 0.22) : Math.round(p.value * 1.15);
    if (userClub.budget < cost) {
      setFeedback(`Caixa insuficiente! Você precisa de ${formatMoney(cost)}, mas tem ${formatMoney(userClub.budget)}.`);
      return;
    }

    const sellerClub = p.clubId ? gameState.clubs[p.clubId] : null;
    // Semi-realistic: top iconic star at a rich rival may refuse if player club reputation is much lower
    if (sellerClub && p.isIconic && userClub.reputation + 16 < sellerClub.reputation && Math.random() < 0.45) {
      setFeedback(`${sellerClub.name} recusou a proposta! ${p.name} prefere disputar a elite no momento.`);
      return;
    }

    onUpdateState((draft) => {
      const buyer = draft.clubs[draft.userClubId];
      const target = draft.players[p.id];
      const oldClubId = target.clubId;

      buyer.budget -= cost;
      buyer.financeHistory.unshift({
        id: `fin_buy_${p.id}_${Date.now()}`,
        round: draft.currentRound,
        label: `Contratação: ${target.name}${oldClubId ? ` (${draft.clubs[oldClubId].shortName})` : ' (Livre)'}`,
        amount: cost,
        type: 'expense',
      });

      if (oldClubId && draft.clubs[oldClubId]) {
        draft.clubs[oldClubId].budget += cost;
      }

      target.clubId = buyer.id;
      target.isStarter = false;
      target.contractSeasons = 3;

      draft.newsFeed.unshift({
        id: `news_buy_${p.id}_${Date.now()}`,
        round: draft.currentRound,
        title: `REFORÇO! ${target.name} assina com o ${buyer.name}!`,
        body: `O clube investiu ${formatMoney(cost)} para trazer o atleta (OVR ${target.overall}).`,
        category: 'transfer',
      });
    });

    setFeedback(`CONTRATADO! ${p.name} agora veste a camisa do ${userClub.name} por ${formatMoney(cost)}!`);
  };

  const sellPlayer = (p: Player) => {
    if (userSquad.length <= 13) {
      setFeedback('Você precisa manter pelo menos 13 jogadores no elenco!');
      return;
    }
    const salePrice = Math.round(p.value * 0.85);
    // Find a rival club to buy
    const buyers = Object.values(gameState.clubs).filter((c) => c.id !== userClub.id);
    const dest = buyers[Math.floor(Math.random() * buyers.length)];

    onUpdateState((draft) => {
      const seller = draft.clubs[draft.userClubId];
      const pl = draft.players[p.id];
      seller.budget += salePrice;
      seller.financeHistory.unshift({
        id: `fin_sell_${p.id}_${Date.now()}`,
        round: draft.currentRound,
        label: `Venda: ${pl.name} para ${dest.shortName}`,
        amount: salePrice,
        type: 'income',
      });
      pl.clubId = dest.id;
      pl.isStarter = false;
    });

    setFeedback(`Vendido! ${p.name} transferido para o ${dest.name} por ${formatMoney(salePrice)}.`);
  };

  const respondOffer = (offerId: string, accept: boolean) => {
    onUpdateState((draft) => {
      const offer = draft.incomingOffers.find((o) => o.id === offerId);
      if (!offer) return;
      const pl = draft.players[offer.playerId];
      const buyer = draft.clubs[offer.fromClubId];
      const seller = draft.clubs[draft.userClubId];

      if (accept && pl && buyer) {
        offer.status = 'ACCEPTED';
        seller.budget += offer.amount;
        buyer.budget = Math.max(0, buyer.budget - offer.amount);
        seller.financeHistory.unshift({
          id: `fin_off_${offer.id}`,
          round: draft.currentRound,
          label: `Venda aceita: ${pl.name} → ${buyer.shortName}`,
          amount: offer.amount,
          type: 'income',
        });
        pl.clubId = buyer.id;
        pl.isStarter = false;
        setFeedback(`Proposta aceita! ${pl.name} vendido ao ${buyer.name} por ${formatMoney(offer.amount)}.`);
      } else {
        offer.status = 'REJECTED';
        setFeedback('Proposta recusada.');
      }
    });
  };

  return (
    <div className="panel-card">
      <div className="panel-header">
        <div>
          <h2>
            <ShoppingBag size={18} className="inline-icon text-gold" /> Mercado de Transferências
          </h2>
          <p className="muted">
            Caixa disponível: <strong className="text-gold">{formatMoney(userClub.budget)}</strong> • Agentes Livres
            custam apenas luvas (22% do valor).
          </p>
        </div>

        <div className="division-pills">
          <button className={tab === 'BUY' ? 'active' : ''} onClick={() => setTab('BUY')}>
            Contratar
          </button>
          <button className={tab === 'SELL' ? 'active' : ''} onClick={() => setTab('SELL')}>
            Vender Elenco
          </button>
          <button className={tab === 'OFFERS' ? 'active' : ''} onClick={() => setTab('OFFERS')}>
            Propostas {pendingOffers.length > 0 && <span className="pill-count">{pendingOffers.length}</span>}
          </button>
        </div>
      </div>

      {feedback && <div className="banner-feedback">{feedback}</div>}

      {tab === 'BUY' && (
        <>
          <div className="filter-bar">
            <div className="search-input">
              <Search size={15} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar jogador ou alcunha..."
              />
            </div>

            <div className="pos-filters">
              {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
                <button key={pos} className={posFilter === pos ? 'active' : ''} onClick={() => setPosFilter(pos)}>
                  {pos === 'ALL' ? 'Todos' : pos}
                </button>
              ))}
            </div>

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={freeAgentsOnly}
                onChange={(e) => setFreeAgentsOnly(e.target.checked)}
              />
              Apenas Agentes Livres
            </label>
          </div>

          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Jogador</th>
                  <th className="hide-mobile">Clube Atual</th>
                  <th>Pos</th>
                  <th className="hide-mobile">Idade</th>
                  <th>OVR</th>
                  <th className="hide-mobile">Especial</th>
                  <th className="hide-mobile">Salário</th>
                  <th>Preço</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {marketPlayers.map((p) => {
                  const c = p.clubId ? gameState.clubs[p.clubId] : null;
                  const price = c ? Math.round(p.value * 1.15) : Math.round(p.value * 0.22);
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="player-cell">
                          <AnimePortrait
                            appearance={p.appearance}
                            size={36}
                            primaryColor={c?.primaryColor || '#334155'}
                            secondaryColor={c?.secondaryColor || '#f8fafc'}
                            pattern={c?.pattern || 'solid'}
                            rarity={p.rarity}
                          />
                          <div>
                            <div className="pl-name">
                              {p.name} {p.isIconic && <Star size={12} fill="#facc15" color="#facc15" />}
                            </div>
                            {p.nickname && <div className="pl-nick">&quot;{p.nickname}&quot;</div>}
                          </div>
                        </div>
                      </td>
                      <td className="hide-mobile">{c ? c.shortName : <span className="status-pill pill-green">LIVRE</span>}</td>
                      <td>
                        <span className="pos-badge" style={{ background: POSITION_COLORS[p.position] }}>
                          {p.role}
                        </span>
                      </td>
                      <td className="hide-mobile">{p.age}</td>
                      <td className="mono">
                        <span className={`ovr-pill ovr-${p.rarity.toLowerCase()}`}>{p.overall}</span>{' '}
                        <span className="muted hide-mobile">/ {p.potential}</span>
                      </td>
                      <td className="hide-mobile">
                        {p.traits[0] ? (
                          <span className="mini-trait">{TRAIT_INFO[p.traits[0]].icon} {TRAIT_INFO[p.traits[0]].short}</span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td className="mono muted hide-mobile">{formatMoney(p.wage)}</td>
                      <td className="mono text-gold">
                        <b>{formatMoney(price)}</b>
                      </td>
                      <td>
                        <button
                          className="btn-xs btn-xs-green"
                          disabled={userClub.budget < price}
                          onClick={() => buyPlayer(p)}
                        >
                          Contratar
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'SELL' && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Jogador</th>
                <th>Pos</th>
                <th>Idade</th>
                <th>OVR</th>
                <th>Salário</th>
                <th>Venda Imediata (85%)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {userSquad.map((p) => {
                const sellVal = Math.round(p.value * 0.85);
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="player-cell">
                        <AnimePortrait
                          appearance={p.appearance}
                          size={34}
                          primaryColor={userClub.primaryColor}
                          secondaryColor={userClub.secondaryColor}
                          pattern={userClub.pattern}
                          rarity={p.rarity}
                        />
                        <span className="pl-name">{p.name}</span>
                      </div>
                    </td>
                    <td>
                      <span className="pos-badge" style={{ background: POSITION_COLORS[p.position] }}>
                        {p.role}
                      </span>
                    </td>
                    <td>{p.age}</td>
                    <td>
                      <span className={`ovr-pill ovr-${p.rarity.toLowerCase()}`}>{p.overall}</span>
                    </td>
                    <td className="mono muted">{formatMoney(p.wage)}</td>
                    <td className="mono text-green">
                      <b>{formatMoney(sellVal)}</b>
                    </td>
                    <td>
                      <button className="btn-xs btn-xs-danger" onClick={() => sellPlayer(p)}>
                        Vender
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'OFFERS' && (
        <div className="offers-list">
          {pendingOffers.length === 0 ? (
            <div className="empty-state">
              <ArrowRightLeft size={32} className="muted" />
              <p>Nenhuma proposta pendente no momento. Jogue rodadas para receber ofertas de outros clubes!</p>
            </div>
          ) : (
            pendingOffers.map((off) => {
              const pl = gameState.players[off.playerId];
              const buyer = gameState.clubs[off.fromClubId];
              if (!pl || !buyer) return null;
              return (
                <div key={off.id} className="offer-card">
                  <AnimePortrait
                    appearance={pl.appearance}
                    size={54}
                    primaryColor={userClub.primaryColor}
                    secondaryColor={userClub.secondaryColor}
                    rarity={pl.rarity}
                  />
                  <div className="offer-body">
                    <div className="offer-title">
                      {buyer.name} oferece <b className="text-gold">{formatMoney(off.amount)}</b> por{' '}
                      <b>{pl.name}</b> (OVR {pl.overall})
                    </div>
                    <div className="muted">Valor de mercado estimado: {formatMoney(pl.value)}</div>
                  </div>
                  <div className="offer-actions">
                    <button className="btn-xs btn-xs-green" onClick={() => respondOffer(off.id, true)}>
                      <Check size={14} /> Aceitar
                    </button>
                    <button className="btn-xs btn-xs-danger" onClick={() => respondOffer(off.id, false)}>
                      <X size={14} /> Recusar
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
