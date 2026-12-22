<script setup>
import AnimationScene from "@/components/example/AnimationScene.vue";
import Breadcrumbs from "@/components/registry/Breadcrumbs.vue";
import { useSeoHeadI18n } from '@/composables/useSeoHead';

useSeoHeadI18n('seo.example');

const demos = [
  { model: 'stele', route: 'GeneratorStele' },
  { model: 'barcode', route: 'GeneratorBarcode' },
  { model: 'grz', route: 'GeneratorGRZ' },
  { model: 'braille', route: 'GeneratorBraille' },
  { model: 'coaster', route: 'GeneratorCoaster' },
  { model: 'nametag', route: 'GeneratorNameTag' },
];

const qrExample = { name: 'GeneratorQR', query: { example: 'qr' } };
</script>

<template lang="pug">
  .container.is-fluid.examples-page
    Breadcrumbs
    .box
      .columns.is-vcentered
        .column.is-half
          h1.title.is-2 {{ $t('seo.example.h1') }}
          p.subtitle.is-4 {{ $t('seo.example.subtitle') }}

          article.message
            .message-body {{ $t('seo.example.qrHint') }}

          router-link.button.is-primary.is-large(:to="qrExample")
            span.icon
              i.fa.fa-cube
            span {{ $t('seo.example.openQR') }}
        .column.is-half
          router-link.qr-example(:to="qrExample" :aria-label="$t('seo.example.openQR')")
            AnimationScene(model="qr")

    .demo-grid(:aria-label="$t('demo.gallery')" role="group")
      router-link.demo-card.box(v-for="demo in demos" :key="demo.model" :to="{ name: demo.route, query: { example: demo.model } }")
        AnimationScene(:model="demo.model")
        .demo-caption
          span {{ $t('demo.' + demo.model) }}
          i.fas.fa-arrow-right(aria-hidden="true")

    .columns
      .column.is-one-third
        article.card
          .card-header.has-background-info
            p.card-header-title Что можно закодировать
          .card-content
            .content
              ul
                li Номер телефона
                li Ссылку на сайт
                li Ссылку на страницу оплаты
                li Ссылки на страницы в социальных сетях
                li Почтовый адрес
                li Адрес электронной почты
                li Код оплаты СБП (для магазинов)
                li ИНН, СНИЛС, номер паспорта
                li WIFI (кафе, ресторан)
                li Памятное событие
      .column.is-one-third
        article.card
          .card-header.has-background-success
            p.card-header-title Где использовать
          .card-content
            .content
              ul
                li В автомобиль под стекло
                li Брелок на ключи
                li Ребенку в карман
                li Пожилым людям в карман
                li Курьерам
                li Животным на ошейник
                li Рекламная акция или информирование
                li Оригинальный подарок
      .column.is-one-third
        article.card
          .card-header.has-background-warning
            p.card-header-title Для чего кодировать в QR-код
          .card-content
            .content
              ul
                li Мгновенный перенос данных в телефон
                li Надежный физический носитель данных
                li Много информации в небольшом формате

    .box
      h2.title.is-4 Как создать 3D-модель с помощью STL-генератора
      p Выберите один из предложенных вариантов: QR-код для печати, визитку с QR, брелок или другую заготовку. В открывшемся окне скорректируйте данные, размер, рамку и подпись, затем сгенерируйте и скачайте STL-файл 3D-модели.
      p Перед тем, как загрузиить файл, обязательно изучите получившуюся модель в окне предварительного просмотра. 3d  модель можно приблизить и повернуть для просмотра с разных сторон.

      article.message.is-info.mt-2
       .message-body
         p Установите радиус угла, чтобы получить круглый QR код с помощью этого генератора.
         p Укажите глубину рамки 2 мм, чтобы она была выше текста и QR-кода.

    .box.constructor-promo
      h2.title.is-4 {{ $t('seo.example.constructorBlock.title') }}
      p {{ $t('seo.example.constructorBlock.text') }}
      router-link.button.is-info.is-medium.mt-3(:to="{ name: 'Constructor' }")
        span.icon
          i.fa.fa-cubes
        span {{ $t('seo.example.constructorBlock.button') }}
</template>

<style scoped>
.examples-page {
  padding-inline: clamp(12px, 2vw, 20px);
}
.examples-page h1.title {
  font: 800 clamp(26px, 3vw, 36px)/1.16 var(--headline);
  letter-spacing: -.035em;
  margin-bottom: 12px;
}
.examples-page h1.title + .subtitle {
  margin-top: 0;
  font-size: 18px;
  line-height: 1.45;
}
.qr-example {
  display: block;
  border-radius: min(16px, var(--radius));
}
.qr-example:hover { box-shadow: 0 0 0 2px var(--accent); }
.demo-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space);
  margin-bottom: 24px;
}
.demo-card.box {
  display: flex;
  flex-direction: column;
  padding: 12px;
  margin: 0;
  border: 1px solid var(--line);
}
.demo-caption {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 12px 4px 2px;
  font-weight: 750;
}
.demo-caption i { color: var(--accent); }
.demo-card.box:hover { border-color: var(--accent); }
@media (max-width: 850px) {
  .demo-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 560px) {
  .examples-page .message-body { padding: 12px; }
  .demo-card.box { padding: 6px; }
  .demo-caption { font-size: 13px; padding: 8px 4px 2px; }
}
@media (max-width: 359px) {
  .demo-caption { font-size: 12px; padding-inline: 0; gap: 4px; }
}
</style>
