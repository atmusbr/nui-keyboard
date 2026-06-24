<script setup>
import { ref, useTemplateRef, watch } from "vue";
import { useVModel, useMouseInElement, useEventListener } from "@vueuse/core";
import { theme } from "@stores/theme";

const props = defineProps({
  min: { default: 0 },
  max: { default: 100 },
  step: { default: 1 },
  digits: { default: 0 },
  modelValue: {},
  disabled: { type: Boolean, default: false },
  required: { type: Boolean, default: false },
  placeholder: {},
});
const emit = defineEmits(["update:modelValue"]);

const scrubber = useTemplateRef("scrubber");
const dragging = ref(false);
const rawValue = ref(0);
const focused = ref(false);

useEventListener("mouseup", () => (dragging.value = false));

const target = useTemplateRef("target");
const onFocus = () => (focused.value = true);
const onBlur = () => (focused.value = false);
const onMousedown = () => {
  if (!props.disabled) {
    dragging.value = true;
    setTimeout(() => {
      target.value && target.value.focus();
    }, 0);
  }
};
const onKeydown = (e) => {
  if ("ArrowRight" === e.key) {
    e.preventDefault();
    model.value = Math.min(
      props.max,
      parseFloat((model.value + props.step).toFixed(props.digits)),
    );
  } else if ("ArrowLeft" === e.key) {
    e.preventDefault();
    model.value = Math.max(
      props.min,
      parseFloat((model.value - props.step).toFixed(props.digits)),
    );
  }
};

const model = useVModel(props, "modelValue", emit);
const { elementX, elementWidth } = useMouseInElement(scrubber);

watch([dragging, elementX], () => {
  if (props.disabled) return;
  const ratio = Math.max(0, Math.min(1, elementX.value / elementWidth.value));
  rawValue.value = props.min + ratio * (props.max - props.min);
  const snapped =
    Math.round((rawValue.value - props.min) / props.step) * props.step +
    props.min;
  if (dragging.value)
    model.value = parseFloat(
      Math.max(props.min, Math.min(props.max, snapped)).toFixed(props.digits),
    );
});
</script>

<template>
  <div
    :class="[
      'rounded-md bg-from/40 pt-3 pb-4 pl-3 space-y-3 ring-1 transition-all duration-500',
      required ? 'pr-9 ring-red-500' : 'pr-3 ring-transparent',
    ]"
  >
    <div
      class="flex items-center justify-between gap-4 text-white/50 leading-4"
    >
      <p class="truncate">{{ placeholder }}</p>
      <p>{{ model }}</p>
    </div>
    <div
      ref="scrubber"
      :class="[
        'relative w-full px-1 h-1.5 rounded select-none',
        { 'cursor-pointer': !disabled },
      ]"
      @mousedown="onMousedown"
    >
      <div class="relative h-full w-full bg-white/10 rounded">
        <div
          :class="['h-full rounded', theme.grayscale ? 'bg-white' : 'bg-main']"
          :style="{ width: ((model - min) / (max - min)) * 100 + '%' }"
        ></div>
        <button
          ref="target"
          :class="[
            'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded',
            theme.grayscale ? 'bg-white' : 'bg-main',
          ]"
          :style="{ left: ((model - min) / (max - min)) * 100 + '%' }"
          @keydown="onKeydown"
          @focus="onFocus"
          @blur="onBlur"
          tabindex="0"
        ></button>
      </div>
    </div>
  </div>
</template>
