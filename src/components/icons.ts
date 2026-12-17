/*
 * Phosphor icons, the same set as the web portal. Imported one by one so the app only bundles the icons it uses.
 * Icons are decorative: the words next to them (or the control's accessibility label) carry the meaning.
 */
import type { Icon as PhosphorIcon } from 'phosphor-react-native';
import type { REQUEST_CATEGORIES } from '@/api/schema';

type RequestCategory = (typeof REQUEST_CATEGORIES)[number];

export type Icon = PhosphorIcon;

export { ArrowSquareOutIcon } from 'phosphor-react-native/src/icons/ArrowSquareOut';
export { AtIcon } from 'phosphor-react-native/src/icons/At';
export { BellIcon } from 'phosphor-react-native/src/icons/Bell';
export { BellSlashIcon } from 'phosphor-react-native/src/icons/BellSlash';
export { BuildingsIcon } from 'phosphor-react-native/src/icons/Buildings';
export { CalendarBlankIcon } from 'phosphor-react-native/src/icons/CalendarBlank';
export { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
export { ChatCircleDotsIcon } from 'phosphor-react-native/src/icons/ChatCircleDots';
export { ChatsCircleIcon } from 'phosphor-react-native/src/icons/ChatsCircle';
export { CheckIcon } from 'phosphor-react-native/src/icons/Check';
export { CheckCircleIcon } from 'phosphor-react-native/src/icons/CheckCircle';
export { ClockIcon } from 'phosphor-react-native/src/icons/Clock';
export { EnvelopeIcon } from 'phosphor-react-native/src/icons/Envelope';
export { EyeIcon } from 'phosphor-react-native/src/icons/Eye';
export { EyeSlashIcon } from 'phosphor-react-native/src/icons/EyeSlash';
export { GlobeIcon } from 'phosphor-react-native/src/icons/Globe';
export { GraduationCapIcon } from 'phosphor-react-native/src/icons/GraduationCap';
export { HandHeartIcon } from 'phosphor-react-native/src/icons/HandHeart';
export { HouseIcon } from 'phosphor-react-native/src/icons/House';
export { IdentificationCardIcon } from 'phosphor-react-native/src/icons/IdentificationCard';
export { InfoIcon } from 'phosphor-react-native/src/icons/Info';
export { InstagramLogoIcon } from 'phosphor-react-native/src/icons/InstagramLogo';
export { ListChecksIcon } from 'phosphor-react-native/src/icons/ListChecks';
export { LightningIcon } from 'phosphor-react-native/src/icons/Lightning';
export { MapPinIcon } from 'phosphor-react-native/src/icons/MapPin';
export { MicrophoneIcon } from 'phosphor-react-native/src/icons/Microphone';
export { PauseIcon } from 'phosphor-react-native/src/icons/Pause';
export { PlayIcon } from 'phosphor-react-native/src/icons/Play';
export { TrashIcon } from 'phosphor-react-native/src/icons/Trash';
export { XIcon } from 'phosphor-react-native/src/icons/X';
export { MinusCircleIcon } from 'phosphor-react-native/src/icons/MinusCircle';
export { NotePencilIcon } from 'phosphor-react-native/src/icons/NotePencil';
export { PaperPlaneRightIcon } from 'phosphor-react-native/src/icons/PaperPlaneRight';
export { PaperPlaneTiltIcon } from 'phosphor-react-native/src/icons/PaperPlaneTilt';
export { PhoneIcon } from 'phosphor-react-native/src/icons/Phone';
export { PlusIcon } from 'phosphor-react-native/src/icons/Plus';
export { ShieldCheckIcon } from 'phosphor-react-native/src/icons/ShieldCheck';
export { SignOutIcon } from 'phosphor-react-native/src/icons/SignOut';
export { SpeakerHighIcon } from 'phosphor-react-native/src/icons/SpeakerHigh';
export { StopIcon } from 'phosphor-react-native/src/icons/Stop';
export { TextAaIcon } from 'phosphor-react-native/src/icons/TextAa';
export { CircleHalfIcon } from 'phosphor-react-native/src/icons/CircleHalf';
export { ArrowCounterClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowCounterClockwise';
export { PersonSimpleCircleIcon } from 'phosphor-react-native/src/icons/PersonSimpleCircle';
export { SirenIcon } from 'phosphor-react-native/src/icons/Siren';
export { UserCircleIcon } from 'phosphor-react-native/src/icons/UserCircle';
export { WarningCircleIcon } from 'phosphor-react-native/src/icons/WarningCircle';
export { XLogoIcon } from 'phosphor-react-native/src/icons/XLogo';
export { ArrowLeftIcon } from 'phosphor-react-native/src/icons/ArrowLeft';
export { ArrowRightIcon } from 'phosphor-react-native/src/icons/ArrowRight';
export { BookOpenTextIcon } from 'phosphor-react-native/src/icons/BookOpenText';
export { DesktopIcon } from 'phosphor-react-native/src/icons/Desktop';
export { LockKeyIcon } from 'phosphor-react-native/src/icons/LockKey';
export { PhoneCallIcon } from 'phosphor-react-native/src/icons/PhoneCall';
export { QuotesIcon } from 'phosphor-react-native/src/icons/Quotes';
export { UsersThreeIcon } from 'phosphor-react-native/src/icons/UsersThree';

import { BedIcon } from 'phosphor-react-native/src/icons/Bed';
import { ChalkboardTeacherIcon } from 'phosphor-react-native/src/icons/ChalkboardTeacher';
import { DotsThreeCircleIcon } from 'phosphor-react-native/src/icons/DotsThreeCircle';
import { ExamIcon } from 'phosphor-react-native/src/icons/Exam';
import { HeadsetIcon } from 'phosphor-react-native/src/icons/Headset';
import { HeartStraightIcon } from 'phosphor-react-native/src/icons/HeartStraight';
import { WheelchairIcon } from 'phosphor-react-native/src/icons/Wheelchair';

export { BedIcon, ExamIcon };

/** One icon per kind of support request, used in the request list, the request page and the new-request form. */
export const categoryIcon: Record<RequestCategory, Icon> = {
  exam_arrangement: ExamIcon,
  lecture_access: ChalkboardTeacherIcon,
  accommodation: BedIcon,
  assistive_device: HeadsetIcon,
  mobility_transport: WheelchairIcon,
  counselling: HeartStraightIcon,
  other: DotsThreeCircleIcon,
};
