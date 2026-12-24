import React from 'react';
import BottomSheet, { type BottomSheetProps } from '@gorhom/bottom-sheet';

type SheetProps = Omit<BottomSheetProps, 'index' | 'snapPoints' | 'enableDynamicSizing' | 'enablePanDownToClose' | 'enableContentPanningGesture' | 'enableHandlePanningGesture' | 'onChange' | 'onClose'> & {
  /** What the sheet shows. Null closes it; a new value opens it fully again. */
  openKey: string | null;
  snapPoints: string[];
  onClose: () => void;
};

/**
 * Bottom sheet that exists only while it is open. The library leaves a closed
 * sheet at its old position when the screen gets taller (iPad rotation, window
 * resize), so it would slide into view and its backdrop would block every tap.
 */
export function Sheet({ openKey, snapPoints, onClose, ...props }: SheetProps) {
  const ref = React.useRef<BottomSheet>(null);
  const [mounted, setMounted] = React.useState(false);
  const [opened, setOpened] = React.useState(false);
  if (openKey !== null && !mounted) {
    setMounted(true);
    setOpened(false);
  }

  React.useEffect(() => {
    const sheet = ref.current;
    if (!sheet) return;
    if (openKey !== null) {
      sheet.expand();
      return;
    }
    sheet.close();
    // A rotation during the closing animation swallows onClose.
    const timer = setTimeout(() => setMounted(false), 1000);
    return () => clearTimeout(timer);
  }, [openKey]);

  if (!mounted) return null;
  return (
    <BottomSheet
      {...props}
      ref={ref}
      index={snapPoints.length - 1}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose
      // A drag during the opening animation would leave the sheet at a wrong height.
      enableContentPanningGesture={opened}
      enableHandlePanningGesture={opened}
      onChange={() => setOpened(true)}
      onClose={() => {
        setMounted(false);
        onClose();
      }}
    />
  );
}
