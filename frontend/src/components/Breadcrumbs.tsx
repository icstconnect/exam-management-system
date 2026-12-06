import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
  onClick?: () => void;
}

/** Accessible, quiet navigation breadcrumb trail across portal and dashboard views. */
export const Breadcrumbs: React.FC<{
  items: BreadcrumbItem[];
  className?: string;
}> = ({ items, className = '' }) => {
  if (!items || items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={`flex items-center flex-wrap gap-1.5 text-[13px] text-neutral-500 dark:text-[#85858b] ${className}`}>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${idx}`}>
            {idx > 0 && (
              <ChevronRight size={14} strokeWidth={1.5} className="text-neutral-400 dark:text-[#5c5c63] shrink-0" aria-hidden="true" />
            )}
            {isLast ? (
              <span className="font-medium text-neutral-900 dark:text-[#ededed] truncate max-w-[260px] sm:max-w-[380px]" aria-current="page">
                {item.label}
              </span>
            ) : item.onClick ? (
              <button
                type="button"
                onClick={item.onClick}
                className="hover:text-neutral-900 dark:hover:text-[#ededed] transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500/40 rounded px-1 -mx-1 truncate max-w-[200px]"
              >
                {item.label}
              </button>
            ) : item.to ? (
              <Link
                to={item.to}
                className="hover:text-neutral-900 dark:hover:text-[#ededed] transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500/40 rounded px-1 -mx-1 truncate max-w-[200px]"
              >
                {item.label}
              </Link>
            ) : (
              <span className="truncate max-w-[200px]">{item.label}</span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

export default Breadcrumbs;
