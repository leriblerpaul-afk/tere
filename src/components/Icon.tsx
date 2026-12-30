import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'calendar'
  | 'list'
  | 'photo'
  | 'settings'
  | 'plus'
  | 'heart'
  | 'heart-outline'
  | 'check'
  | 'search'
  | 'close'
  | 'chevron-left'
  | 'chevron-right'
  | 'dice'
  | 'trash'
  | 'edit'
  | 'filter'
  | 'pin'
  | 'clock'
  | 'share'
  | 'link'
  | 'bell'
  | 'minus'
  | 'route'
  | 'bulb'
  | 'wallet'
  | 'bag'
  | 'bed'
  | 'plane'
  | 'boat'
  | 'car'
  | 'shuttle'
  | 'mask'
  | 'fork'
  | 'note'
  | 'phone'
  | 'up'
  | 'down'
  | 'warning'
  | 'chevron-up'
  | 'chevron-down'
  | 'file'
  | 'info'
  | 'speech'
  | 'mic'
  | 'play'
  | 'stop'
  | 'copy'
  | 'download'
  | 'swap'
  | 'drag'
  | 'camera'
  | 'lock'
  | 'map'
  | 'refresh'
  | 'sun'
  | 'cloud'
  | 'rain'
  | 'storm';

interface IconProps {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
}

/** Jeu d'icônes au trait, dessinées pour Tandem et Tere (pas de police d'icônes à charger). */
export function Icon({ name, size = 24, color, strokeWidth = 2 }: IconProps) {
  const p = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      {name === 'calendar' && (
        <>
          <Rect x="3" y="5" width="18" height="16" rx="4" {...p} />
          <Path d="M3 10h18M8 3v4M16 3v4" {...p} />
          <Circle cx="12" cy="15" r="1.5" fill={color} />
        </>
      )}
      {name === 'list' && (
        <>
          <Path d="M12 3l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.4 7.2 17.9l.9-5.4L4.2 8.7l5.4-.8z" {...p} />
          <Path d="M5 21h14" {...p} />
        </>
      )}
      {name === 'photo' && (
        <>
          <Rect x="3" y="4" width="18" height="16" rx="4" {...p} />
          <Circle cx="9" cy="10" r="2" {...p} />
          <Path d="M21 16l-5-5-9 9" {...p} />
        </>
      )}
      {name === 'settings' && (
        <>
          <Circle cx="12" cy="12" r="3" {...p} />
          <Path
            d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
            {...p}
          />
        </>
      )}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...p} />}
      {(name === 'heart' || name === 'heart-outline') && (
        <Path
          d="M12 20s-7-4.4-9.2-9A4.8 4.8 0 0 1 12 6.6 4.8 4.8 0 0 1 21.2 11C19 15.6 12 20 12 20z"
          {...p}
          fill={name === 'heart' ? color : 'none'}
        />
      )}
      {name === 'check' && <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} />}
      {name === 'search' && (
        <>
          <Circle cx="11" cy="11" r="7" {...p} />
          <Path d="M20 20l-3.5-3.5" {...p} />
        </>
      )}
      {name === 'close' && <Path d="M6 6l12 12M18 6L6 18" {...p} />}
      {name === 'chevron-left' && <Path d="M15 5l-7 7 7 7" {...p} />}
      {name === 'chevron-right' && <Path d="M9 5l7 7-7 7" {...p} />}
      {name === 'dice' && (
        <>
          <Rect x="4" y="4" width="16" height="16" rx="4" {...p} />
          <Circle cx="9" cy="9" r="1.3" fill={color} />
          <Circle cx="15" cy="15" r="1.3" fill={color} />
          <Circle cx="15" cy="9" r="1.3" fill={color} />
          <Circle cx="9" cy="15" r="1.3" fill={color} />
        </>
      )}
      {name === 'trash' && <Path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" {...p} />}
      {name === 'edit' && <Path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" {...p} />}
      {name === 'filter' && <Path d="M4 6h16M7 12h10M10 18h4" {...p} />}
      {name === 'pin' && (
        <>
          <Path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" {...p} />
          <Circle cx="12" cy="9.5" r="2.5" {...p} />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle cx="12" cy="12" r="9" {...p} />
          <Path d="M12 7v5l3 2" {...p} />
        </>
      )}
      {name === 'bell' && (
        <>
          <Path d="M6 10a6 6 0 0 1 12 0c0 4 1.5 6 2 7H4c.5-1 2-3 2-7z" {...p} />
          <Path d="M10 20a2 2 0 0 0 4 0" {...p} />
        </>
      )}
      {name === 'share' && <Path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" {...p} />}
      {name === 'link' && (
        <Path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" {...p} />
      )}
      {name === 'minus' && <Path d="M5 12h14" {...p} />}
      {name === 'route' && (
        <>
          <Circle cx="6" cy="18.5" r="2.4" {...p} />
          <Circle cx="18" cy="5.5" r="2.4" {...p} />
          <Path d="M8.6 18.5H15a3.4 3.4 0 0 0 0-6.8H9a3.1 3.1 0 0 1 0-6.2h6.4" {...p} />
        </>
      )}
      {name === 'bulb' && <Path d="M9 18h6M10 21h4M12 3a6.3 6.3 0 0 0-3.8 11.3c.6.5.9 1.1.9 1.7h5.8c0-.6.3-1.2.9-1.7A6.3 6.3 0 0 0 12 3z" {...p} />}
      {name === 'wallet' && (
        <>
          <Path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17v3M4 7.500V17a2.5 2.5 0 0 0 2.5 2.500H20V8H6" {...p} />
          <Circle cx="16" cy="13.8" r="1.3" fill={color} />
        </>
      )}
      {name === 'bag' && <Path d="M5 8h14v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM9 8V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v3M9 12v5M15 12v5" {...p} />}
      {name === 'bed' && <Path d="M3 19V6M3 15h18v4M21 15v-2.500a3 3 0 0 0-3-3h-7V15M7 11.500a1.5 1.5 0 1 0 0-.1" {...p} />}
      {name === 'plane' && <Path d="M10.2 13.800L3 11.500l1.5-1.6 7 .6 4.7-4.800c1-1 2.7-1.4 3.3-.8s.2 2.3-.8 3.300l-4.8 4.7.6 7L12.9 21.400z" {...p} />}
      {name === 'boat' && <Path d="M4 15h16l-2 4.500H6.500zM12 3v12M12 4c4 1.5 6 4.5 6 8.500h-6M9.5 6.500L6 12.500h3.5" {...p} />}
      {name === 'car' && (
        <>
          <Path d="M4 16.500v-4l2-5.500h12l2 5.500v4zM4 12.500h16" {...p} />
          <Path d="M6 16.500V19M18 16.500V19" {...p} />
        </>
      )}
      {name === 'shuttle' && (
        <>
          <Path d="M4 6h13l3 6v5H4zM4 12h16M10 6v6" {...p} />
          <Circle cx="8" cy="18" r="1.8" {...p} />
          <Circle cx="16" cy="18" r="1.8" {...p} />
        </>
      )}
      {name === 'mask' && <Path d="M3.5 8h13v4a3.5 3.5 0 0 1-3.5 3.500c-1.5 0-2-1.5-3-1.500s-1.5 1.5-3 1.500A3.5 3.5 0 0 1 3.5 12zM20 3v11.500a4.5 4.5 0 0 1-4.5 4.500H13" {...p} />}
      {name === 'fork' && <Path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2 0-3-2-3-5.500S15.5 3 17 3z" {...p} />}
      {name === 'note' && <Path d="M5 4h14v11l-5 5H5zM14 20v-5h5M9 9h6M9 12.500h4" {...p} />}
      {name === 'phone' && <Path d="M6 3.500h3l1.5 4.5-2 1.500a12 12 0 0 0 6 6l1.5-2 4.5 1.500v3a2 2 0 0 1-2 2C11 20 4 13 4 5.500a2 2 0 0 1 2-2z" {...p} />}
      {name === 'up' && <Path d="M12 20V4M5 11l7-7 7 7" {...p} />}
      {name === 'down' && <Path d="M12 4v16M5 13l7 7 7-7" {...p} />}
      {name === 'chevron-up' && <Path d="M5 15l7-7 7 7" {...p} />}
      {name === 'chevron-down' && <Path d="M5 9l7 7 7-7" {...p} />}
      {name === 'warning' && <Path d="M12 4l9 16H3zM12 10v4.500M12 17.300v.1" {...p} />}
      {name === 'file' && <Path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6" {...p} />}
      {name === 'info' && (
        <>
          <Circle cx="12" cy="12" r="9" {...p} />
          <Path d="M12 11v5.500M12 7.500v.1" {...p} />
        </>
      )}
      {name === 'mic' && <Path d="M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11.500a7 7 0 0 0 14 0M12 18.500V22" {...p} />}
      {name === 'play' && <Path d="M8 5l11 7-11 7z" {...p} fill={color} />}
      {name === 'stop' && <Path d="M7 7h10v10H7z" {...p} fill={color} />}
      {name === 'speech' && <Path d="M4 5h16v11h-9l-4 4v-4H4zM8 9.500h8M8 12.500h5" {...p} />}
      {name === 'copy' && <Path d="M9 8h11v13H9zM5 16H4V3h11v2" {...p} />}
      {name === 'download' && <Path d="M12 3v12M6 10l6 6 6-6M4 21h16" {...p} />}
      {name === 'swap' && <Path d="M7 4L3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7" {...p} />}
      {name === 'drag' && <Path d="M5 9h14M5 15h14" {...p} />}
      {name === 'camera' && (
        <>
          <Path d="M3 8h4l2-3h6l2 3h4v11H3z" {...p} />
          <Circle cx="12" cy="13" r="3.5" {...p} />
        </>
      )}
      {name === 'lock' && <Path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" {...p} />}
      {name === 'map' && <Path d="M3 6l6-2.5 6 2.5 6-2.500V18l-6 2.500L9 18l-6 2.500zM9 3.500V18M15 6v14.5" {...p} />}
      {name === 'refresh' && <Path d="M20 12a8 8 0 1 1-2.5-5.800M20 3v4.500h-4.5" {...p} />}
      {name === 'sun' && (
        <>
          <Circle cx="12" cy="12" r="4.5" {...p} />
          <Path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400" {...p} />
        </>
      )}
      {(name === 'cloud' || name === 'rain' || name === 'storm') && <Path d={`M7 ${name === 'cloud' ? 19 : 15}h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.300-1A4.500 4.500 0 0 0 7 ${name === 'cloud' ? 19 : 15}z`} {...p} />}
      {name === 'rain' && <Path d="M8 18l-1 3M12.500 18l-1 3M17 18l-1 3" {...p} />}
      {name === 'storm' && <Path d="M13 14l-3 4h4l-3 4" {...p} />}
    </Svg>
  );
}
