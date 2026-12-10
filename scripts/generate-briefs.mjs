import fs from "node:fs";
import ts from "typescript";
import {Document,Packer,Paragraph,TextRun,HeadingLevel} from "docx";
import {PDFDocument,StandardFonts,rgb} from "pdf-lib";
const source=fs.readFileSync("app/start-project/guided-questions.ts","utf8");
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {paths,common,closing}=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
fs.mkdirSync("public/briefs",{recursive:true});
const instructions="Complete the questions and email this document to mail@rabbiteksolutions.com. Do not include passwords or confidential records.";
for(const [index,[type,specific]] of Object.entries(paths).entries()){
 const questions=[...common,...specific,...closing];
 const children=[new Paragraph({text:"RABBITEK SOLUTIONS",heading:HeadingLevel.TITLE}),new Paragraph({text:type+" | Project Design Brief",heading:HeadingLevel.HEADING_1}),new Paragraph(instructions)];
 const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold),form=pdf.getForm();
 let page,y;
 function newPage(){page=pdf.addPage([595,842]);y=790;line("RABBITEK SOLUTIONS",16,true);line(type+" | Project Design Brief",14,true);y-=12}
 function line(s,size=11,strong=false){page.drawText(s,{x:42,y,size,font:strong?bold:font,color:rgb(.08,.16,.27)});y-=size+7}
 function wrap(s,width=490){const lines=[];let row="";for(const word of s.split(" ")){if(font.widthOfTextAtSize(row+" "+word,11)>width){lines.push(row);row=word}else row+=(row?" ":"")+word}if(row)lines.push(row);return lines}
 function textField(name,height){const field=form.createTextField(name);field.enableMultiline();field.addToPage(page,{x:42,y:y-height,width:510,height,borderWidth:1,borderColor:rgb(.65,.72,.78),font});field.setFontSize(11);y-=height+16}
 newPage();for(const l of wrap(instructions))line(l);y-=10;
 for(const [i,q] of questions.entries()){
 const prompt=(i+1)+". "+q.prompt+(q.optional?" (optional)":"");
 children.push(new Paragraph({text:prompt,heading:HeadingLevel.HEADING_2,keepNext:true}));
 const options=q.options||[];const needed=wrap(prompt).length*18+(options.length?options.length*19+45:85)+(q.custom?55:0);if(y-needed<65)newPage();
 for(const l of wrap(prompt))line(l,11,true);
 if(options.length){
 const hint=q.multi?"Select all that apply":"Select one";
 children.push(new Paragraph(hint));line(hint);
 const radio=q.multi?null:form.createRadioGroup("q"+i);
 for(const [j,o] of options.entries()){children.push(new Paragraph({children:[new TextRun("[ ] "+o)]}));if(radio)radio.addOptionToPage("option"+j,page,{x:43,y:y-1,width:12,height:12});else form.createCheckBox("q"+i+"_"+j).addToPage(page,{x:43,y:y-1,width:12,height:12});page.drawText(o,{x:64,y,size:11,font});y-=19}
 if(q.custom){children.push(new Paragraph("Other / custom response: ______________________________"));line("Other / custom response:");textField("custom"+i,35)}
 y-=8;
 }else{children.push(new Paragraph("Type your answer here: __________________________________"),new Paragraph("________________________________________________________"));textField("answer"+i,55)}
 }
 if(y<140)newPage();line("Customer consent",12,true);for(const l of wrap("I agree to Rabbitek storing this information for project consultation."))line(l);form.createCheckBox("consent").addToPage(page,{x:42,y:y-4,width:14,height:14});page.drawText("I agree",{x:64,y,size:11,font});
 children.push(new Paragraph({text:"Customer consent",heading:HeadingLevel.HEADING_2}),new Paragraph("[ ] I agree to Rabbitek storing this information for project consultation."));
 const doc=new Document({sections:[{children}]});fs.writeFileSync("public/briefs/"+index+".docx",await Packer.toBuffer(doc));fs.writeFileSync("public/briefs/"+index+".pdf",await pdf.save());console.log("Generated Word and PDF briefs:",type);
}

for(let i=0;i<Object.keys(paths).length;i++)for(const ext of ["docx","pdf"]){const file="public/briefs/"+i+"."+ext;if(fs.statSync(file).size<100)throw new Error("Invalid brief: "+file)}
console.log("Verified all "+Object.keys(paths).length*2+" brief files exist.");
