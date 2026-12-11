import {
  buildChannelMetadata,
  ChannelSchedulePage,
} from "@/components/ChannelSchedulePage";

export async function generateMetadata() {
  return buildChannelMetadata("disney-plus");
}

export default function DisneyPlusPage() {
  return <ChannelSchedulePage channelId="disney-plus" />;
}
