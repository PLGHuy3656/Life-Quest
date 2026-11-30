import React from 'react'

interface MascotSceneBackdropProps {
  isNightMode?: boolean
}

/**
 * Official LifeQuest cozy study-room backdrop adapted for full-screen mobile portrait:
 * warm cream wall, cork pinboard with 4 sticky notes, 4-pane sunlit window (or starry night),
 * cozy wooden study chair, and foreground wooden desk with books, steaming mug & plant.
 */
export const MascotSceneBackdrop: React.FC<MascotSceneBackdropProps> = ({
  isNightMode = false
}) => {
  return (
    <svg
      viewBox="0 0 420 760"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 0
      }}
    >
      <defs>
        <linearGradient id="lq-m-room-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isNightMode ? '#EAE0D2' : '#FDF6EA'} />
          <stop offset="100%" stopColor={isNightMode ? '#DECDB8' : '#F6E9D5'} />
        </linearGradient>
        <radialGradient id="lq-m-room-spot" cx="50%" cy="56%" r="48%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isNightMode ? 0.38 : 0.84} />
          <stop offset="70%" stopColor="#FFF8EC" stopOpacity={isNightMode ? 0.14 : 0.34} />
          <stop offset="100%" stopColor="#FFF8EC" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lq-m-win-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isNightMode ? '#182C46' : '#E6F4F1'} />
          <stop offset="100%" stopColor={isNightMode ? '#29486E' : '#F6FAF6'} />
        </linearGradient>
        <linearGradient id="lq-m-desk-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E8CBA9" />
          <stop offset="100%" stopColor="#D7B28A" />
        </linearGradient>
        <linearGradient id="lq-m-desk-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#CCA278" />
          <stop offset="100%" stopColor="#B88B60" />
        </linearGradient>
      </defs>

      {/* Warm cozy study room wall + soft spotlight behind Fox */}
      <rect width="420" height="760" fill="url(#lq-m-room-wall)" />
      <circle cx="210" cy="430" r="195" fill="url(#lq-m-room-spot)" />

      {/* Left Wall: Cork Pinboard with 4 pastel sticky notes */}
      <g transform="translate(22, 168)">
        <rect width="122" height="110" rx="14" fill="#DFC39F" />
        <rect x="8" y="8" width="106" height="94" rx="8" fill="#EAD6BA" />

        {/* Sticky 1: Warm yellow + teal check */}
        <g transform="translate(16, 15) rotate(-2)">
          <rect width="40" height="36" rx="5" fill="#FFF3BD" />
          <circle cx="20" cy="5" r="3" fill="#F26B3A" />
          <path d="M11 18L16 22.5L25 13" stroke="#168C78" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="9" y="27" width="21" height="2.8" rx="1.4" fill="#C9B368" />
        </g>

        {/* Sticky 2: Soft mint + teal check */}
        <g transform="translate(65, 15) rotate(2)">
          <rect width="40" height="36" rx="5" fill="#DDF3EA" />
          <circle cx="20" cy="5" r="3" fill="#168C78" />
          <path d="M11 18L16 22.5L25 13" stroke="#168C78" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="9" y="27" width="19" height="2.8" rx="1.4" fill="#88BFA9" />
        </g>

        {/* Sticky 3: Soft peach/blush + lines */}
        <g transform="translate(16, 59) rotate(1.5)">
          <rect width="40" height="36" rx="5" fill="#FCE1D8" />
          <circle cx="20" cy="5" r="3" fill="#16324A" />
          <rect x="8" y="14" width="19" height="2.8" rx="1.4" fill="#E39B84" />
          <rect x="8" y="21" width="24" height="2.8" rx="1.4" fill="#E39B84" />
          <rect x="8" y="28" width="16" height="2.8" rx="1.4" fill="#E39B84" />
        </g>

        {/* Sticky 4: Soft sky blue + checkbox */}
        <g transform="translate(65, 59) rotate(-1.5)">
          <rect width="40" height="36" rx="5" fill="#E1EEFA" />
          <circle cx="20" cy="5" r="3" fill="#F26B3A" />
          <rect x="8" y="14" width="8" height="8" rx="1.8" stroke="#16324A" strokeWidth="1.8" fill="none" />
          <rect x="20" y="17" width="13" height="2.5" rx="1.2" fill="#8DB0D1" />
          <rect x="8" y="27" width="22" height="2.5" rx="1.2" fill="#8DB0D1" />
        </g>
      </g>

      {/* Subtle botanical leaf accent top-center */}
      <g transform="translate(0, 128)" opacity="0.68">
        <path d="M266 0C258 20 248 36 234 48" stroke="#6FA88E" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <ellipse cx="256" cy="20" rx="11" ry="5" transform="rotate(-24 256 20)" fill="#9EC7B3" />
        <ellipse cx="242" cy="36" rx="10" ry="4.5" transform="rotate(18 242 36)" fill="#7EB49A" />
      </g>

      {/* Right Wall: 4-Pane Sunlit Window (or Starry Night) */}
      <g transform="translate(274, 158)">
        <rect width="124" height="146" rx="12" fill="#FFFFFF" />
        <rect x="8" y="8" width="108" height="130" rx="6" fill="url(#lq-m-win-sky)" />

        {!isNightMode ? (
          <>
            <circle cx="82" cy="40" r="16" fill="#F6C85F" opacity="0.34" />
            <circle cx="82" cy="40" r="10.5" fill="#F6C85F" opacity="0.92" />
            <path d="M8 110C30 90 54 96 76 82C92 73 106 80 116 89V138H8V110Z" fill="#B5DBCB" />
            <path d="M8 122C38 106 68 112 116 98V138H8V122Z" fill="#7DBBA3" />
          </>
        ) : (
          <>
            <circle cx="82" cy="38" r="11" fill="#FFF3BD" />
            <circle cx="87" cy="35" r="9" fill="#1D3554" />
            <circle cx="30" cy="28" r="1.8" fill="#FFF8DC" />
            <circle cx="48" cy="44" r="1.4" fill="#FFF8DC" />
            <circle cx="96" cy="64" r="1.6" fill="#FFF8DC" />
            <path d="M8 112C32 94 56 100 78 88C94 80 106 86 116 94V138H8V112Z" fill="#284A63" />
            <path d="M8 124C38 110 68 116 116 104V138H8V124Z" fill="#1B354A" />
          </>
        )}

        {/* White window mullions */}
        <rect x="59" y="8" width="6.5" height="130" fill="#FFFFFF" />
        <rect x="8" y="70" width="108" height="6.5" fill="#FFFFFF" />
        {/* Window sill */}
        <rect x="-5" y="144" width="134" height="8" rx="4" fill="#EDE2D0" />
      </g>

      {/* Cozy Wooden Study Chair peeking behind desk on left-center */}
      <g transform="translate(104, 422)">
        <rect x="12" y="0" width="110" height="78" rx="20" fill="#C99768" />
        <rect x="20" y="8" width="94" height="62" rx="15" fill="#E3C7A6" />
        <rect x="25" y="13" width="84" height="52" rx="11" fill="#DFECE5" />
        <circle cx="52" cy="38" r="2.6" fill="#9BBCAE" />
        <circle cx="82" cy="38" r="2.6" fill="#9BBCAE" />
        <rect x="2" y="64" width="18" height="54" rx="8" fill="#BA895C" />
        <rect x="114" y="64" width="18" height="54" rx="8" fill="#BA895C" />
        <rect x="14" y="88" width="106" height="28" rx="10" fill="#D5B18C" />
      </g>

      {/* Foreground Cozy Wooden Study Desk */}
      <rect x="0" y="556" width="420" height="84" fill="url(#lq-m-desk-top)" />
      <rect x="0" y="556" width="420" height="4" fill="#F4DFC4" opacity="0.88" />
      <rect x="0" y="636" width="420" height="124" fill="url(#lq-m-desk-front)" />

      {/* Left Desk Props: Stack of 3 colorful books */}
      <g transform="translate(26, 510)">
        <rect x="0" y="33" width="66" height="15" rx="4" fill="#168C78" />
        <rect x="7" y="37" width="52" height="3.5" rx="1.6" fill="#6CC5B5" opacity="0.65" />
        <rect x="5" y="18" width="56" height="15" rx="4" fill="#F6C85F" />
        <rect x="12" y="21.5" width="40" height="3.5" rx="1.6" fill="#FFF1C2" opacity="0.7" />
        <rect x="10" y="3" width="46" height="15" rx="4" fill="#F26B3A" />
        <rect x="16" y="7" width="28" height="3.2" rx="1.5" fill="#FFC5AE" opacity="0.7" />
      </g>

      {/* Right Desk Props: Cozy white steaming mug + tiny potted plant */}
      <g transform="translate(310, 516)">
        <ellipse cx="18" cy="42" rx="17" ry="4" fill="#A9805A" opacity="0.25" />
        <rect x="2" y="15" width="28" height="26" rx="7" fill="#FFFFFF" stroke="#E4D6C4" strokeWidth="1.6" />
        <path d="M30 20H35C38.2 20 40.8 22.6 40.8 25.8C40.8 29 38.2 31.6 35 31.6H30" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" fill="none" />
        <path d="M11 9C11 5.5 14.5 5.5 14.5 2" stroke="#C5A98C" strokeWidth="2" strokeLinecap="round" opacity="0.78" />
        <path d="M21 9C21 5.5 24.5 5.5 24.5 2" stroke="#C5A98C" strokeWidth="2" strokeLinecap="round" opacity="0.78" />
      </g>

      <g transform="translate(362, 506)">
        <ellipse cx="16" cy="51" rx="14" ry="3.5" fill="#A9805A" opacity="0.24" />
        <path d="M6 31H26L23 50H9L6 31Z" fill="#D98B5F" />
        <ellipse cx="16" cy="21" rx="6" ry="11" fill="#168C78" />
        <ellipse cx="9" cy="25" rx="5" ry="8.5" transform="rotate(-24 9 25)" fill="#49B09A" />
        <ellipse cx="23" cy="25" rx="5" ry="8.5" transform="rotate(24 23 25)" fill="#49B09A" />
      </g>

      {/* Soft grounding shadow under 3D Fox on the desk surface */}
      <ellipse cx="210" cy="596" rx="84" ry="15" fill="#9A7249" opacity="0.22" />
      <ellipse cx="210" cy="596" rx="52" ry="9" fill="#845F39" opacity="0.16" />
    </svg>
  )
}

export default MascotSceneBackdrop
