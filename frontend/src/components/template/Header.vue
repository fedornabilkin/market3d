<script setup>
import { discussionUrl } from './design';
import { useThemeStore } from '@/store/theme';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Sunny, Moon, Monitor, QuestionFilled } from '@element-plus/icons-vue';
import { useTourStore } from '@/store/tour';

const themeStore = useThemeStore();
const router = useRouter();
const route = useRoute();
const tourStore = useTourStore();
const isKeychainCalculator = computed(() => route.name === 'KeychainCalculator');

const TOUR_PAGES = ['Main', 'GeneratorQR', 'GeneratorGRZ', 'GeneratorBraille', 'GeneratorCoaster', 'GeneratorStele', 'GeneratorNameTag', 'Constructor'];

const startTour = async () => {
  const current = router.currentRoute.value.name;
  if (TOUR_PAGES.includes(current)) {
    tourStore.openFor(current);
  } else {
    await router.push({ name: 'Main' });
    tourStore.openFor('Main');
  }
};
</script>

<template lang="pug">
nav.navbar(role='navigation' aria-label='main navigation')
  .navbar-brand
    a.navbar-item(href='/')
      img(src='../../assets/logo.png' alt='vsqr.ru 3d генератор stl')
  .navbar-menu
    .navbar-start(v-if="!isKeychainCalculator")
      .navbar-item
        router-link.button.is-small.gen-nav-btn(:to="{ name: 'GeneratorQR' }" :title="$t('g.goToGeneratorQR')" :aria-label="$t('g.goToGeneratorQR')")
          span.icon
            i.fa.fa-qrcode
          span.is-hidden-mobile {{ $t('g.goToGeneratorQR') }}
      .navbar-item
        router-link.button.is-small.gen-nav-btn(:to="{ name: 'GeneratorBarcode' }" :title="$t('g.goToGeneratorBarcode')" :aria-label="$t('g.goToGeneratorBarcode')")
          span.icon
            i.fa.fa-barcode
          span.is-hidden-mobile {{ $t('g.goToGeneratorBarcode') }}
      .navbar-item
        router-link.button.is-small.gen-nav-btn(:to="{ name: 'GeneratorGRZ' }" :title="$t('g.goToGeneratorGRZ')" :aria-label="$t('g.goToGeneratorGRZ')")
          span.icon
            i.fa.fa-car
          span.is-hidden-mobile {{ $t('g.goToGeneratorGRZ') }}
      .navbar-item
        router-link.button.is-small.gen-nav-btn(:to="{ name: 'GeneratorBraille' }" :title="$t('g.goToGeneratorBraille')" :aria-label="$t('g.goToGeneratorBraille')")
          span.icon
            i.fa.fa-braille
          span.is-hidden-mobile {{ $t('g.goToGeneratorBraille') }}
      .navbar-item
        router-link.button.is-small.gen-nav-btn(:to="{ name: 'GeneratorCoaster' }" :title="$t('g.goToGeneratorCoaster')" :aria-label="$t('g.goToGeneratorCoaster')")
          span.icon
            i.fa.fa-bullseye
          span.is-hidden-mobile {{ $t('g.goToGeneratorCoaster') }}
      .navbar-item
        router-link.button.is-small.gen-nav-btn(:to="{ name: 'GeneratorNameTag' }" :title="$t('g.goToGeneratorNameTag')" :aria-label="$t('g.goToGeneratorNameTag')")
          span.icon
            i.fa.fa-signature
          span.is-hidden-mobile {{ $t('g.goToGeneratorNameTag') }}
      .navbar-item
        router-link.button.is-small.gen-nav-btn(:to="{ name: 'GeneratorStele' }" :title="$t('g.goToGeneratorStele')" :aria-label="$t('g.goToGeneratorStele')")
          span.icon
            i.fa.fa-heart
          span.is-hidden-mobile {{ $t('g.goToGeneratorStele') }}
      .navbar-item
        router-link.button.is-small.gen-nav-btn(:to="{ name: 'Constructor' }" :title="$t('g.goToConstructor')" :aria-label="$t('g.goToConstructor')")
          span.icon
            i.fa.fa-cubes
          span.is-hidden-mobile {{ $t('g.goToConstructor') }}
      .navbar-item
        router-link.button.is-small.gen-nav-btn(:to="{ name: 'KeychainCalculator' }" :title="$t('g.goToKeychainCalculator')" :aria-label="$t('g.goToKeychainCalculator')")
          span.icon
            i.fa.fa-calculator
          span.is-hidden-mobile {{ $t('g.goToKeychainCalculator') }}
    .navbar-end
      .navbar-item
        a.button.is-small.gen-discuss-btn(:href="discussionUrl" target="_blank" rel="noopener noreferrer" :title="$t('t.discussionButton')" :aria-label="$t('t.discussionButton')")
          span.icon
            i.fa.fa-comments
          span.is-hidden-mobile {{$t('t.discussionButton')}}
      .navbar-item
        a.button.is-small.gen-tg-header-btn(href="https://t.me/+W4Rsqz4svmBkZmMy" target="_blank" rel="noopener noreferrer" :title="$t('t.tgChannelButton')" :aria-label="$t('t.tgChannelButton')")
          span.icon
            i.fab.fa-telegram
          span.is-hidden-mobile {{$t('t.tgChannelButton')}}
      .navbar-item
        el-button.gen-tour-btn(
          circle
          :icon="QuestionFilled"
          aria-label="Пройти тур"
          title="Пройти тур заново"
          @click="startTour"
        )
      .navbar-item
        el-dropdown(trigger="click" placement="bottom-end" @command="themeStore.setTheme")
          el-button(
            circle
            :icon="themeStore.effectiveTheme === 'dark' ? Moon : Sunny"
            aria-label="Тема оформления"
          )
          template(#dropdown)
            el-dropdown-menu
              el-dropdown-item(
                :command="'light'"
                :class="{ 'is-active': themeStore.theme === 'light' }"
              )
                el-icon
                  Sunny
                span Светлая
              el-dropdown-item(
                :command="'dark'"
                :class="{ 'is-active': themeStore.theme === 'dark' }"
              )
                el-icon
                  Moon
                span Тёмная
              el-dropdown-item(
                :command="'system'"
                :class="{ 'is-active': themeStore.theme === 'system' }"
              )
                el-icon
                  Monitor
                span Системная
</template>
