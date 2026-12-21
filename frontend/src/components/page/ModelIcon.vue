<script setup>
defineProps({ model: String });
</script>

<template>
  <svg class="model-icon" viewBox="0 0 96 76" aria-hidden="true" fill="currentColor">
    <g v-if="model === 'QR'" transform="rotate(-10 48 38)">
      <rect x="22" y="12" width="52" height="56" rx="9" />
      <rect x="22" y="8" width="52" height="56" rx="9" class="face"/>
      <path d="M30 16h14v14H30zm22 0h14v14H52zM30 38h14v14H30z" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M34 20h6v6h-6zm22 0h6v6h-6zM34 42h6v6h-6zM50 36h7v7h-7zm12 0h6v14h-6zm-12 12h12v6H50z"/>
    </g>
    <g v-else-if="model === 'GRZ'" transform="rotate(-10 48 38)">
      <rect x="6" y="25" width="84" height="34" rx="7"/>
      <rect x="6" y="21" width="84" height="34" rx="7" class="face" />
      <rect x="10" y="25" width="76" height="26" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>
      <path d="M62 25v26" stroke="currentColor" stroke-width="2"/>
      <text x="15" y="45" font-size="18" font-weight="800">A 123</text>
      <text x="67" y="40" font-size="13" font-weight="800">77</text>
      <rect x="68" y="43" width="12" height="3" rx="1"/>
    </g>
    <g v-else-if="model === 'Braille'" transform="rotate(-10 48 38)">
      <rect x="13" y="18" width="70" height="48" rx="10"/>
      <rect x="13" y="14" width="70" height="48" rx="10" class="face"/>
      <g v-for="(row,i) in [[23,33,43,53,63],[23,43,63,73],[33,43,53,63]]" :key="i">
        <circle v-for="x in row" :key="x" :cx="x" :cy="27+i*11" r="4"/>
      </g>
    </g>
    <g v-else-if="model === 'Stele'">
      <path d="M16 58h64l5 8H11z"/>
      <path d="M21 37 41 56 77 19" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round"/>
      <path d="M18 35 40 56 75 18" fill="none" stroke="var(--face)" stroke-width="10" stroke-linecap="round"/>
      <path d="M41 44 24 27C12 13 31 1 41 14 51 1 70 13 58 27Z"/>
      <path d="M26 20q1-5 6-5" stroke="white" opacity=".8" fill="none" stroke-linecap="round" stroke-width="3"/>
    </g>
    <g v-else-if="model === 'Coaster'" transform="rotate(-12 48 38)">
      <ellipse cx="48" cy="43" rx="37" ry="24"/>
      <ellipse cx="48" cy="37" rx="37" ry="24" class="face"/>
      <ellipse v-for="r in [10,20,30]" :key="r" cx="48" cy="37" :rx="r" :ry="r*.63" fill="none" stroke="currentColor" stroke-width="3"/>
    </g>
    <g v-else-if="model === 'NameTag'" transform="rotate(-12 48 38)">
      <circle cx="17" cy="33" r="10" stroke="currentColor" fill="none" stroke-width="5"/>
      <rect x="20" y="20" width="69" height="46" rx="17"/>
      <rect x="20" y="15" width="69" height="46" rx="17" class="face"/>
      <text x="32" y="49" font-weight="800" font-size="34">Aa</text>
    </g>
    <g v-else>
      <g v-for="(xy,i) in ['8 30','48 30','28 6']" :key="i" :transform="'translate('+xy+')'">
        <path d="M20 0 40 10v22L20 42 0 32V10Z"/>
        <path d="M20 0 40 10 20 20 0 10Z" class="face"/>
        <path d="M20 20 40 10v22L20 42Z" opacity=".24" fill="#14162e"/>
      </g>
    </g>
  </svg>
</template>
