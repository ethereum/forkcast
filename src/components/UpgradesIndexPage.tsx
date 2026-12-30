import React from 'react';
import { EipDrawerProvider } from './eip/EipDrawerProvider';
import { UpgradeExplorer, type UpgradeExplorerProps } from './network-upgrade/UpgradeExplorer';

const UpgradesIndexPage: React.FC<UpgradeExplorerProps> = props => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">
            Network Upgrades
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Where Ethereum has been and where it's headed. Pick an upgrade to see where it stands.
          </p>
        </div>

        <EipDrawerProvider>
          <UpgradeExplorer {...props} />
        </EipDrawerProvider>
      </div>
    </div>
  );
};

export default UpgradesIndexPage;
