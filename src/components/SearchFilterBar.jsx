import { RotateCcw, Search } from 'lucide-react';

const CATEGORIES = [
  { id: 'all', label: 'All Categories' },
  { id: 'concert', label: 'Concert' },
  { id: 'conference', label: 'Conference' },
  { id: 'sports', label: 'Sports' },
  { id: 'theatre', label: 'Theatre' },
];

export function SearchFilterBar({ filters, onChange, onReset, hasActiveFilters }) {
  const update = (patch) => {
    onChange({ ...filters, ...patch });
  };

  return (
    <div className="filter-panel">
      <div className="filter-top-row">
        <div
          role="group"
          aria-label="Filter by event category"
          className="segmented-control"
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => update({ category: cat.id })}
              className={`segmented-tab ${filters.category === cat.id ? 'active' : ''}`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {hasActiveFilters && (
          <button type="button" onClick={onReset} className="btn btn-secondary btn-sm">
            <RotateCcw size={14} aria-hidden="true" />
            <span>Reset Filters</span>
          </button>
        )}
      </div>

      <div className="filter-inputs-grid">
        <div>
          <label htmlFor="filter-q" className="field-label">
            Event name or code
          </label>
          <div className="search-input-wrap">
            <Search size={16} className="search-icon" aria-hidden="true" />
            <input
              id="filter-q"
              type="search"
              value={filters.q}
              onChange={(e) => update({ q: e.target.value })}
              placeholder="Search title or code..."
              className="field-input has-icon"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-venue" className="field-label">
            Venue
          </label>
          <input
            id="filter-venue"
            type="text"
            value={filters.venue}
            onChange={(e) => update({ venue: e.target.value })}
            placeholder="Any venue"
            className="field-input"
          />
        </div>

        <div>
          <label htmlFor="filter-start-date" className="field-label">
            From date
          </label>
          <input
            id="filter-start-date"
            type="date"
            value={filters.startDate}
            onChange={(e) => update({ startDate: e.target.value })}
            className="field-input"
          />
        </div>

        <div>
          <label htmlFor="filter-end-date" className="field-label">
            To date
          </label>
          <input
            id="filter-end-date"
            type="date"
            value={filters.endDate}
            onChange={(e) => update({ endDate: e.target.value })}
            className="field-input"
          />
        </div>

        <div className="price-pair">
          <div>
            <label htmlFor="filter-min-price" className="field-label">
              Min ₹
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="1"
              value={filters.minPrice}
              onChange={(e) => update({ minPrice: e.target.value })}
              placeholder="0"
              className="field-input tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="filter-max-price" className="field-label">
              Max ₹
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="1"
              value={filters.maxPrice}
              onChange={(e) => update({ maxPrice: e.target.value })}
              placeholder="5000"
              className="field-input tabular-nums"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
