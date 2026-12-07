import type {Metadata} from "next";
import Admin from "./Admin";
export const metadata:Metadata={title:"Administration | Rabbitek Solutions",robots:{index:false,follow:false}};
export default function Page(){return <Admin/>}
