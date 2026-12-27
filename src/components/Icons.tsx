import React from 'react';
import {
  CheckCircle2,
  Clapperboard,
  Crown,
  Film,
  Image as ImageIcon,
  Layout,
  Mic,
  Palette,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { AgentIconKey } from '../types/agency';

export const AgentIcon: React.FC<{ icon: AgentIconKey; size?: number; color?: string }> = ({
  icon,
  size = 19,
  color,
}) => {
  const props = { size, color, strokeWidth: 2 };
  switch (icon) {
    case 'crown': return <Crown {...props} />;
    case 'search': return <Search {...props} />;
    case 'sparkles': return <Sparkles {...props} />;
    case 'shield-check': return <ShieldCheck {...props} />;
    case 'clapperboard': return <Clapperboard {...props} />;
    case 'palette': return <Palette {...props} />;
    case 'image': return <ImageIcon {...props} />;
    case 'mic': return <Mic {...props} />;
    case 'film': return <Film {...props} />;
    case 'check-circle': return <CheckCircle2 {...props} />;
    case 'layout': return <Layout {...props} />;
    case 'send': return <Send {...props} />;
    case 'trending-up': return <TrendingUp {...props} />;
  }
};
