import {useEffect, useState} from 'react';
import {Sprout} from 'lucide-react';
import {ArtworkId} from '../types/kiosk';

interface ProduceArtworkProps {
  name: string;
  imageUrl?: string;
  artworkId?: ArtworkId;
  className?: string;
}

function BotanicalIllustration({artworkId = 'generic'}: {artworkId?: ArtworkId}) {
  switch (artworkId) {
    case 'kangkong':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#EFF3EC" />
          <circle cx="120" cy="95" r="58" fill="#E3ECE0" />
          <path d="M84 134 C92 102, 102 76, 114 44" stroke="#2D6A4F" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M120 138 C120 106, 122 76, 124 38" stroke="#1F5E3B" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          <path d="M152 134 C144 102, 136 78, 130 48" stroke="#40916C" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M114 44 C98 48, 86 64, 96 76 C106 72, 114 58, 114 44 Z" fill="#2D6A4F" />
          <path d="M124 38 C142 42, 152 58, 140 70 C130 66, 122 52, 124 38 Z" fill="#1F5E3B" />
          <path d="M98 84 C78 86, 68 98, 78 110 C90 108, 98 96, 98 84 Z" fill="#40916C" />
          <path d="M140 82 C160 84, 170 96, 160 108 C148 106, 140 94, 140 82 Z" fill="#2D6A4F" />
          <path d="M92 120 H148" stroke="#B08968" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
    case 'ampalaya':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#EFF3EC" />
          <circle cx="120" cy="92" r="56" fill="#E3ECE0" />
          <ellipse cx="122" cy="94" rx="58" ry="22" transform="rotate(-14 122 94)" fill="#2D6A4F" />
          <ellipse cx="116" cy="88" rx="44" ry="11" transform="rotate(-14 116 88)" fill="#40916C" />
          <circle cx="90" cy="98" r="4.5" fill="#52B788" />
          <circle cx="106" cy="92" r="5" fill="#52B788" />
          <circle cx="124" cy="89" r="5" fill="#52B788" />
          <circle cx="142" cy="86" r="4.5" fill="#52B788" />
          <circle cx="112" cy="105" r="4" fill="#1B4332" />
          <circle cx="132" cy="101" r="4" fill="#1B4332" />
          <path d="M65 108 C55 110, 50 104, 52 98" stroke="#1B4332" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'sayote':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#EFF3EC" />
          <circle cx="120" cy="92" r="56" fill="#E4ECE0" />
          <path d="M120 44 C138 44, 152 68, 150 96 C148 124, 134 138, 118 138 C102 138, 88 124, 88 96 C88 68, 102 44, 120 44 Z" fill="#95D5B2" />
          <path d="M120 44 C130 56, 132 122, 118 138" stroke="#52B788" strokeWidth="2.5" fill="none" />
          <path d="M104 54 C98 84, 98 114, 108 134" stroke="#74C69D" strokeWidth="2" fill="none" />
          <path d="M136 56 C142 84, 140 114, 130 134" stroke="#74C69D" strokeWidth="2" fill="none" />
          <path d="M106 130 C114 136, 124 136, 132 130" stroke="#40916C" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'repolyo':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#EFF3EC" />
          <circle cx="120" cy="92" r="56" fill="#E1ECE0" />
          <circle cx="120" cy="92" r="44" fill="#74C69D" />
          <path d="M84 82 C96 60, 140 60, 154 88" stroke="#D8F3DC" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M90 112 C104 82, 146 84, 156 106" stroke="#40916C" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M100 130 C112 108, 136 106, 146 122" stroke="#2D6A4F" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'patatas':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#F2EFE9" />
          <circle cx="120" cy="92" r="56" fill="#EAE4D8" />
          <ellipse cx="102" cy="98" rx="34" ry="24" transform="rotate(-12 102 98)" fill="#C8A27A" />
          <ellipse cx="142" cy="88" rx="30" ry="22" transform="rotate(16 142 88)" fill="#D4B08C" />
          <circle cx="94" cy="94" r="2" fill="#8C6B48" />
          <circle cx="112" cy="104" r="2" fill="#8C6B48" />
          <circle cx="146" cy="84" r="2" fill="#8C6B48" />
          <circle cx="132" cy="94" r="1.8" fill="#8C6B48" />
        </svg>
      );
    case 'karot':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#F3F0EA" />
          <circle cx="120" cy="92" r="56" fill="#EBE5DA" />
          <path d="M74 118 L156 72 C164 68, 170 78, 162 86 L82 126 C74 128, 70 122, 74 118 Z" fill="#E07A2E" />
          <path d="M88 112 L148 82 C154 78, 158 86, 152 92 L94 118 Z" fill="#EB8C44" />
          <path d="M160 76 C172 64, 180 56, 184 48" stroke="#2D6A4F" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <path d="M162 80 C178 76, 188 70, 192 64" stroke="#40916C" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M110 100 L114 108 M130 90 L134 97" stroke="#B95B19" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'luya':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#F2EFE8" />
          <circle cx="120" cy="92" r="56" fill="#E9E3D5" />
          <path d="M78 106 C78 90, 96 86, 108 92 C118 76, 134 74, 140 88 C154 84, 166 94, 160 106 C154 118, 138 118, 128 114 C118 124, 82 122, 78 106 Z" fill="#D5B278" />
          <path d="M98 98 C104 96, 110 98, 114 102" stroke="#A6824B" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M128 94 C134 92, 140 94, 144 98" stroke="#A6824B" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'sili':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#EFF3EC" />
          <circle cx="120" cy="92" r="56" fill="#E2ECE0" />
          <path d="M74 118 C104 114, 136 96, 158 64 C162 60, 168 64, 164 72 C146 106, 114 126, 76 124 C70 124, 70 119, 74 118 Z" fill="#40916C" />
          <path d="M88 128 C116 124, 148 106, 168 78 C172 74, 176 78, 172 84 C154 116, 122 134, 90 132 Z" fill="#52B788" />
          <path d="M161 65 C166 56, 172 52, 178 52" stroke="#1B4332" strokeWidth="3" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'sinigang_mix':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#EEF2EC" />
          <circle cx="120" cy="92" r="56" fill="#E3EAE0" />
          <path d="M72 114 H168 L158 136 H82 Z" fill="#C9B496" />
          <circle cx="100" cy="98" r="14" fill="#D6453A" />
          <ellipse cx="130" cy="90" rx="10" ry="26" transform="rotate(24 130 90)" fill="#F4F5F0" />
          <path d="M90 88 C98 64, 118 54, 134 52" stroke="#2D6A4F" strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M140 94 C150 74, 160 66, 170 64" stroke="#40916C" strokeWidth="4.5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'pinakbet_mix':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#F1F0EA" />
          <circle cx="120" cy="92" r="56" fill="#E8E5DA" />
          <path d="M74 114 H166 L156 136 H84 Z" fill="#C2A784" />
          <path d="M88 112 C88 86, 118 82, 128 112 Z" fill="#E08E26" />
          <ellipse cx="142" cy="94" rx="10" ry="24" transform="rotate(-18 142 94)" fill="#5E2B7A" />
          <path d="M108 86 C122 68, 144 62, 160 66" stroke="#2D6A4F" strokeWidth="4.5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'banana':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#F4F1E8" />
          <circle cx="120" cy="92" r="56" fill="#ECE6D5" />
          <path d="M80 110 C96 134, 146 126, 164 78 C166 72, 158 68, 152 74 C138 108, 102 114, 86 100 C80 96, 76 104, 80 110 Z" fill="#EAB308" />
          <path d="M72 96 C88 122, 138 114, 156 66 C158 60, 150 56, 144 62 C130 96, 94 102, 78 88 C72 84, 68 90, 72 96 Z" fill="#FACC15" />
          <path d="M148 64 L162 54" stroke="#785A28" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
    case 'calamansi':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#EFF3EC" />
          <circle cx="120" cy="92" r="56" fill="#E3ECE0" />
          <circle cx="102" cy="100" r="24" fill="#40916C" />
          <circle cx="140" cy="96" r="22" fill="#2D6A4F" />
          <circle cx="120" cy="72" r="20" fill="#52B788" />
          <path d="M120 52 C130 42, 144 42, 150 50 C140 56, 128 56, 120 52 Z" fill="#1F5E3B" />
        </svg>
      );
    case 'papaya':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#F4F0E8" />
          <circle cx="120" cy="92" r="56" fill="#ECE4D6" />
          <ellipse cx="120" cy="94" rx="34" ry="48" transform="rotate(-18 120 94)" fill="#EA8C2E" />
          <ellipse cx="116" cy="92" rx="18" ry="34" transform="rotate(-18 116 92)" fill="#F5A642" />
          <path d="M104 46 C100 38, 96 34, 90 36" stroke="#2D6A4F" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'sugar':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#F3EFEA" />
          <circle cx="120" cy="92" r="56" fill="#EAE2D7" />
          <path d="M68 124 C78 96, 102 74, 120 74 C138 74, 162 96, 172 124 Z" fill="#A46B39" />
          <path d="M78 124 C88 102, 106 86, 120 86 C134 86, 152 102, 162 124 Z" fill="#B97D49" />
          <rect x="70" y="122" width="100" height="10" rx="5" fill="#D5C7B6" />
        </svg>
      );
    case 'soy_sauce':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#F1EFEA" />
          <circle cx="120" cy="92" r="56" fill="#E6E2D9" />
          <rect x="108" y="38" width="24" height="18" rx="3" fill="#8D2B24" />
          <path d="M108 56 L96 74 V134 C96 138, 100 142, 106 142 H134 C140 142, 144 138, 144 134 V74 L132 56 Z" fill="#3B2314" />
          <rect x="100" y="86" width="40" height="28" rx="3" fill="#F4F1EA" />
          <rect x="108" y="96" width="24" height="6" rx="2" fill="#8D2B24" />
        </svg>
      );
    case 'vinegar':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#EFF2EE" />
          <circle cx="120" cy="92" r="56" fill="#E3E8E1" />
          <rect x="108" y="38" width="24" height="18" rx="3" fill="#2D6A4F" />
          <path d="M108 56 L96 74 V134 C96 138, 100 142, 106 142 H134 C140 142, 144 138, 144 134 V74 L132 56 Z" fill="#E7D8A8" />
          <rect x="100" y="86" width="40" height="28" rx="3" fill="#FFFFFF" />
          <rect x="108" y="96" width="24" height="6" rx="2" fill="#2D6A4F" />
        </svg>
      );
    default:
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#EFF3EC] text-[#1F5E3B]">
          <Sprout className="h-10 w-10 stroke-[1.75]" />
        </div>
      );
  }
}

export function ProduceArtwork({name, imageUrl, artworkId, className = ''}: ProduceArtworkProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imageUrl]);

  if (imageUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#ECEEE8] ${className}`}>
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#EFF3EC] ${className}`}>
      <BotanicalIllustration artworkId={artworkId} />
    </div>
  );
}
