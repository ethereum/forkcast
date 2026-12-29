import React, { useLayoutEffect, useRef } from 'react';
import { getUpgradeById, shortUpgradeName } from '../data/upgrades';
import { getUpgradeStatusColor } from '../utils/colors';
import { canonicalHref } from '../utils/path';
import ClientPriorityTab from './glamsterdam/ClientPriorityTab';
import TestComplexityTab from './glamsterdam/TestComplexityTab';
import PublicNetworkUpgradePage from './PublicNetworkUpgradePage';
import { UpgradeMascot } from './ui';

/** Upgrades in planning that carry client preferences and test complexity beside their overview. */
export type PlannedUpgradeId = 'heze' | 'bogota';

export type PlannedUpgradeTab = 'overview' | 'client-priority' | 'test-complexity';

const TABS: { key: PlannedUpgradeTab; subpath: string; label: string }[] = [
  { key: 'overview', subpath: '', label: 'Overview' },
  { key: 'client-priority', subpath: '/client-priority', label: 'Client Preferences' },
  { key: 'test-complexity', subpath: '/test-complexity', label: 'Test Complexity' },
];

interface PlannedUpgradePageProps {
  upgradeId: PlannedUpgradeId;
  /** Which tab this Astro route renders. Each tab is its own page. */
  activeTab: PlannedUpgradeTab;
}

const PlannedUpgradePage: React.FC<PlannedUpgradePageProps> = ({ upgradeId, activeTab }) => {
  const upgrade = getUpgradeById(upgradeId)!;
  const activeTabRef = useRef<HTMLAnchorElement>(null);

  useLayoutEffect(() => {
    activeTabRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <a href="/upgrades/" className="text-slate-600 hover:text-slate-800 dark:text-slate-300 dark:hover:text-slate-100 mb-6 inline-block text-sm font-medium">
            ← All Network Upgrades
          </a>

          <div className="pb-0">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between">
              <div className="flex-1">
                <div className="flex items-center justify-between lg:justify-start gap-3 mb-3">
                  <h1 className="text-3xl font-light text-slate-900 dark:text-slate-100 tracking-tight">
                    <span className="lg:hidden">{shortUpgradeName(upgrade.name)}</span>
                    <span className="hidden lg:inline">{upgrade.name}</span>
                    <UpgradeMascot upgradeId={upgradeId} className="ml-2" />
                  </h1>
                  <span className={`lg:hidden px-3 py-1 text-xs font-medium rounded ${getUpgradeStatusColor(upgrade.status)}`}>
                    {upgrade.status}
                  </span>
                </div>
                <p className="text-base text-slate-600 dark:text-slate-300 mb-2 leading-relaxed max-w-2xl">{upgrade.description}</p>
                {upgrade.metaEipLink && (
                  <div className="mb-4">
                    <a
                      href={upgrade.metaEipLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm text-purple-600 hover:text-purple-800 dark:text-purple-400 dark:hover:text-purple-300 underline decoration-1 underline-offset-2 transition-colors"
                    >
                      View Meta EIP Discussion
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    </a>
                  </div>
                )}
              </div>
              <div className="hidden lg:block">
                <span className={`px-3 py-1 text-xs font-medium rounded ${getUpgradeStatusColor(upgrade.status)}`}>
                  {upgrade.status}
                </span>
              </div>
            </div>
          </div>

          <div className="-mx-6 mt-4">
            <div className="overflow-x-auto px-6 pb-3">
              <div className="flex gap-6 border-b border-slate-200 dark:border-slate-700 min-w-max">
                {TABS.map((tab) => {
                  const active = tab.key === activeTab;
                  return (
                    <a
                      key={tab.key}
                      href={canonicalHref(`${upgrade.path}${tab.subpath}`)}
                      ref={active ? activeTabRef : undefined}
                      className={`pb-2 text-sm font-medium transition-colors border-b-2 -mb-px whitespace-nowrap ${
                        active
                          ? 'border-purple-600 dark:border-purple-400 text-purple-700 dark:text-purple-300'
                          : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-500'
                      }`}
                    >
                      {tab.label}
                    </a>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Tab content */}
        {activeTab === 'overview' && (
          <PublicNetworkUpgradePage
            forkName={upgradeId}
            displayName={upgrade.name}
            description={upgrade.description}
            status={upgrade.status}
            activationDate={upgrade.activationDate}
            metaEipLink={upgrade.metaEipLink}
            embedded
            skipHeader
          />
        )}
        {activeTab === 'client-priority' && <ClientPriorityTab fork={upgradeId} />}
        {activeTab === 'test-complexity' && <TestComplexityTab fork={upgradeId} />}
      </div>
    </div>
  );
};

export default PlannedUpgradePage;
