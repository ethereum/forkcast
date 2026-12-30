import React from 'react';
import { toHref } from '../navigation';
import { preloadEipDrawer, useOpenEipOnClick } from './EipDrawerProvider';

interface EipLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'onClick'> {
  eipId: number;
}

/**
 * A link to an EIP that opens it in the drawer under an `EipDrawerProvider`, and is an
 * ordinary link elsewhere. It goes to the EIP's page unless given another `href`.
 */
export const EipLink: React.FC<EipLinkProps> = ({ eipId, href = toHref(`/eips/${eipId}`), ...rest }) => {
  const onClick = useOpenEipOnClick(eipId);
  const preload = onClick && preloadEipDrawer;
  return <a href={href} onClick={onClick} onMouseEnter={preload} onFocus={preload} {...rest} />;
};
