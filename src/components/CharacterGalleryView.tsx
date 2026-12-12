import React, { useMemo, useState } from 'react';
import { Search, ShieldCheck, Sparkles, Star, Users } from 'lucide-react';
import { GameState, PlayerRarity } from '../types/game';
import { formatMoney, POSITION_COLORS, TRAIT_INFO } from '../data/animeTraits';
import { AnimePortrait } from './AnimePortrait';

interface CharacterGalleryViewProps {
  gameState: GameState;
}

export const CharacterGalleryView: React.FC<CharacterGalleryViewProps> = ({ gameState }) => {
  const [category, setCategory] = useState<'ICONIC' | 'PLAYERS' | 'REFEREES' | 'COACHES'>('ICONIC');
  const [rarityFilter, setRarityFilter] = useState<PlayerRarity | 'ALL'>('ALL');
  const [search, setSearch] = useState('');

  const allPlayers = useMemo(() => Object.values(gameState.players), [gameState.players]);
  const allCoaches = useMemo(() => Object.values(gameState.clubs).map((c) => ({ club: c, coach: c.coach })), [gameState.clubs]);

  const filteredPlayers = useMemo(() => {
    return allPlayers
      .filter((p) => {
        if (category === 'ICONIC' && !p.isIconic) return false;
        if (rarityFilter !== 'ALL' && p.rarity !== rarityFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          if (!p.name.toLowerCase().includes(q) && !(p.nickname || '').toLowerCase().includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 72);
  }, [allPlayers, category, rarityFilter, search]);

  return (
    <div className="panel-card">
      <div className="panel-header">
        <div>
          <h2>
            <Sparkles size={18} className="inline-icon text-gold" /> Álbum de Personagens Anime (
            {allPlayers.length + gameState.referees.length + allCoaches.length} personagens no universo)
          </h2>
          <p className="muted">
            Explore os craques lendários, jogadores dos 24 clubes, árbitros com personalidades próprias e técnicos rivais.
          </p>
        </div>

        <div className="division-pills">
          <button className={category === 'ICONIC' ? 'active' : ''} onClick={() => setCategory('ICONIC')}>
            <Star size={14} /> Craques Icônicos ({allPlayers.filter((p) => p.isIconic).length})
          </button>
          <button className={category === 'PLAYERS' ? 'active' : ''} onClick={() => setCategory('PLAYERS')}>
            <Users size={14} /> Todos Atletas ({allPlayers.length})
          </button>
          <button className={category === 'REFEREES' ? 'active' : ''} onClick={() => setCategory('REFEREES')}>
            <ShieldCheck size={14} /> Árbitros ({gameState.referees.length})
          </button>
          <button className={category === 'COACHES' ? 'active' : ''} onClick={() => setCategory('COACHES')}>
            Técnicos ({allCoaches.length})
          </button>
        </div>
      </div>

      {(category === 'ICONIC' || category === 'PLAYERS') && (
        <>
          <div className="filter-bar">
            <div className="search-input">
              <Search size={15} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar personagem ou alcunha..."
              />
            </div>

            <div className="pos-filters">
              {(['ALL', 'LEGEND', 'ELITE', 'RARE', 'COMMON'] as const).map((r) => (
                <button key={r} className={rarityFilter === r ? 'active' : ''} onClick={() => setRarityFilter(r)}>
                  {r === 'ALL' ? 'Todas Raridades' : r}
                </button>
              ))}
            </div>
          </div>

          <div className="anime-cards-grid">
            {filteredPlayers.map((p) => {
              const club = p.clubId ? gameState.clubs[p.clubId] : null;
              return (
                <div key={p.id} className={`anime-card rarity-border-${p.rarity.toLowerCase()}`}>
                  <div className="anime-card-head">
                    <AnimePortrait
                      appearance={p.appearance}
                      size={74}
                      primaryColor={club?.primaryColor || '#334155'}
                      secondaryColor={club?.secondaryColor || '#f8fafc'}
                      pattern={club?.pattern || 'solid'}
                      rarity={p.rarity}
                    />
                    <div className="anime-card-title">
                      <div className="anime-card-badges">
                        <span className="pos-badge" style={{ background: POSITION_COLORS[p.position] }}>
                          {p.role}
                        </span>
                        <span className={`ovr-pill ovr-${p.rarity.toLowerCase()}`}>{p.overall}</span>
                      </div>
                      <h4>{p.name}</h4>
                      {p.nickname && <div className="nick-highlight">&quot;{p.nickname}&quot;</div>}
                      <div className="muted">
                        {club ? club.name : 'Agente Livre'} • {p.age}a
                      </div>
                    </div>
                  </div>
                  <p className="anime-card-bio">{p.bio}</p>
                  <div className="anime-card-foot">
                    <div className="traits-wrap compact">
                      {p.traits.map((t) => (
                        <span key={t} className="mini-trait" style={{ borderColor: TRAIT_INFO[t].color }}>
                          {TRAIT_INFO[t].icon} {TRAIT_INFO[t].short}
                        </span>
                      ))}
                    </div>
                    <span className="mono text-gold">{formatMoney(p.value)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {category === 'REFEREES' && (
        <div className="anime-cards-grid">
          {gameState.referees.map((ref) => (
            <div key={ref.id} className="anime-card rarity-border-rare">
              <div className="anime-card-head">
                <AnimePortrait appearance={ref.appearance} size={74} roleVariant="referee" rarity="RARE" />
                <div className="anime-card-title">
                  <div className="rarity-tag">ÁRBITRO OFICIAL</div>
                  <h4>{ref.name}</h4>
                  <div className="nick-highlight">&quot;{ref.nickname}&quot;</div>
                  <div className="muted">
                    {ref.nationality} • {ref.age} anos
                  </div>
                </div>
              </div>
              <p className="anime-card-bio">{ref.bio}</p>
              <div className="ref-stats-row">
                <span>
                  Rigor Cartão: <b>{ref.strictness}</b>
                </span>
                <span>
                  Tolerância: <b>{ref.foulTolerance}</b>
                </span>
                <span>
                  Impedimento: <b>{ref.offsideAccuracy}%</b>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {category === 'COACHES' && (
        <div className="anime-cards-grid">
          {allCoaches.map(({ club, coach }) => (
            <div key={coach.id} className="anime-card rarity-border-elite">
              <div className="anime-card-head">
                <AnimePortrait
                  appearance={coach.appearance}
                  size={74}
                  primaryColor={club.primaryColor}
                  roleVariant="coach"
                  rarity="ELITE"
                />
                <div className="anime-card-title">
                  <div className="rarity-tag">{club.name}</div>
                  <h4>{coach.name}</h4>
                  <div className="nick-highlight">&quot;{coach.nickname}&quot;</div>
                  <div className="muted">
                    Esquema: <b>{coach.preferredFormation}</b> • Tática: <b>{coach.tacticalSkill}</b>
                  </div>
                </div>
              </div>
              <p className="anime-card-bio">{coach.bio}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
