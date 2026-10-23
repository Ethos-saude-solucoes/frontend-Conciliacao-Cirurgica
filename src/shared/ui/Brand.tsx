import { Divider, Image } from "@mantine/core";
import erasto from "@/assets/erasto.png";
import ethos from "@/assets/ethos.png";

export function BrandLogos({ height = 28 }: { height?: number }) {
  return (
    <span className="logo-chip">
      <Image src={erasto} alt="Hospital Erasto Gaertner" h={height} w="auto" fit="contain" />
      <Divider orientation="vertical" />
      <Image src={ethos} alt="Ethos Saúde" h={height} w="auto" fit="contain" />
    </span>
  );
}
