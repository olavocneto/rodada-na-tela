import {
  buildChannelMetadata,
  ChannelSchedulePage,
} from "@/components/ChannelSchedulePage";

export async function generateMetadata() {
  return buildChannelMetadata("cazetv");
}

export default function CazeTvPage() {
  return <ChannelSchedulePage channelId="cazetv" />;
}
