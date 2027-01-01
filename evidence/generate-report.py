from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet,ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,Table,TableStyle,PageBreak
from reportlab.lib.pagesizes import A4
from xml.sax.saxutils import escape
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
pdf=root/'Exam_Report_241835.pdf'
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='Hero',fontName='Helvetica-Bold',fontSize=30,leading=34,textColor=colors.HexColor('#193c2e'),spaceAfter=8))
styles.add(ParagraphStyle(name='SectionX',fontName='Helvetica-Bold',fontSize=14,leading=18,textColor=colors.HexColor('#215e49'),spaceBefore=11,spaceAfter=6))
styles.add(ParagraphStyle(name='BodyX',fontName='Helvetica',fontSize=10,leading=14,spaceAfter=7,textColor=colors.HexColor('#263a30')))
styles.add(ParagraphStyle(name='CellX',fontName='Helvetica',fontSize=9,leading=12,textColor=colors.HexColor('#263a30')))
styles.add(ParagraphStyle(name='WhiteX',fontName='Helvetica-Bold',fontSize=9,leading=12,textColor=colors.white))
story=[]
def p(t):story.append(Paragraph(t,styles['BodyX']))
def h(t):story.append(Paragraph(t,styles['SectionX']))
def tbl(data, widths):
    rows=[[Paragraph(escape(str(v)),styles['WhiteX' if i==0 else 'CellX']) for v in row] for i,row in enumerate(data)]
    t=Table(rows,colWidths=[x*mm for x in widths],repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#215e49')),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.HexColor('#f0f5ee'),colors.white]),('VALIGN',(0,0),(-1,-1),'TOP'),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7),('LINEBELOW',(0,-1),(-1,-1),.5,colors.HexColor('#dbe5d9'))]))
    story.append(t);story.append(Spacer(1,7))
story.append(Paragraph('PARALLAX',styles['Hero']))
p('<b>The Fourth Shadow | Final FSWD Lab, Section C</b><br/>Roll number: 241835 (inferred from supplied GitHub username; student must confirm)<br/>1 January 2027 | AI-assisted implementation and verified evidence')
h('1  System delivered')
p('The original Umbra/Parallax starter is preserved as the main-branch baseline in the accompanying Git history bundle. The solution uses React, Redux, NestJS, TypeORM and PostgreSQL. The director opens a certified score and queues an instruction, the operator records the realised outcome and the critic publishes a completed reviewed performance. The interface includes both lattice levels, three audience projections and a two-frame salt wall, private previews, routed score/policy/journal views and a lighting laboratory.')
h('2  Exact choreography and verification')
p('Every target is checked using Manhattan adjacency, distinct destinations and simultaneous trajectories. The realised pose is checked after every permitted stall; previous and current salt marks are unioned. At each state, the planner minimizes the lexicographic maximum energy/loss pair over all permitted outcomes. A separate verifier independently calculates geometry, scoring, feasible continuation and optimality.')
tbl([['Score','Guaranteed pair','Full-execution-only optimum','Independent verification'],['The Twins','(14, 2031)','(12, 1711)','21 certificate states'],['The Ferryman','(14, 1548)','(12, 1506)','22 certificate states'],['Matinee (cue 1 moved)','Impossible','(12, 1711)','6 minimum pixel edits'],['Ferryman edited East pixel','Impossible','Impossible','No static placements for edited cue']],[45,36,48,45])
p('Matinee edits: (1,1,0), (1,1,1), (1,2,0), (1,2,2), (1,2,3), (1,2,5). Screen indexes are East=0, West=1 and Roof=2. The independent verifier rejects the intentionally removed root outcome. The fixed and adaptive preferred instructions first differ at beat 3 along a stall branch. In the supplied Ferryman execution, the first realised divergence is beat 1 and poses rejoin at beat 2; the used stall allowance still differs.')
h('3  Visibility modelling')
p('1,500 fitting, 300 selection and 1,000 final evaluation observations from disjoint complete sessions. Selected logistic regression, refitted on sessions 1–90; scaled contrast/100, focus/100, haze/25. The final evaluation was not used to select the model.')
tbl([['Method','Test rows','Brier score'],['Training fraction baseline','1000','0.246400'],['Logistic regression (selected)','1000','0.165482'],['Smoothed histogram','1000','0.175182']],[86,40,48])
p('Evaluation session 98 had Brier 0.284581. All five probability bands, empty-band handling, training command and model comparison are retained in data/calibration.json and evidence/model-training.json.')
story.append(PageBreak())
story.append(Paragraph('Verification & release',styles['Hero']))
h('4  Real evidence obtained')
tbl([['Verification','Outcome'],['Domain and independent expected-results tests','49 passed'],['Real PostgreSQL API assertions','12 passed (embedded PostgreSQL 19 test instance)'],['Browser end-to-end journeys','3 passed (local development profile)'],['Public supplied performances','Both Published, v19'],['Preferred policy performances','Twins (13, 1732), Ferryman (13, 1527), Published v19'],['Database replay','5 shows matched accepted state'],['Two connections, same show lock','Expected 55P03 timeout, about 363 ms; unrelated lock about 17 ms'],['20,000-row synthetic history query','Bitmap Index Scan on composite key captured']],[77,97])
p('The role passwords and signing key are generated privately with scripts/setup.cjs. A transaction locks each show, checks complete command identity, accepts only the current version, stores state and journal, and returns the original snapshot for idempotent replay. The cache uses immutable version keys, always reading the latest authoritative version from PostgreSQL. Journal rows are protected by a database trigger.')
h('5  Deployment and limitations')
p('Compose config provides two instances, NGINX, PostgreSQL, Redis, Prometheus and Grafana. GitHub Actions installs from lockfile, builds/tests, audits, scans, exercises the Compose stack, and publishes the verified image digest before staging and examination checks. Hosted runners shut down; an authorised lab Docker engine or approved remote runner is required for a live assessed demonstration.')
p('<b>Not yet externally verified:</b> Docker Compose end-to-end, Redis integration, backup restore into separate container, healthy/interrupted 1,000-operation measurements, Grafana alert firing, GitHub board/PR review, registry digest, staging/examination approval, and rollback. Scripts and configuration are provided; collect genuine evidence in the authorised environment. The first browser attempt exposed a selector issue and was corrected; the three local browser journeys subsequently passed. No deployment or review result is invented.')
h('6  Demonstration and individual work')
p('Start at the director desk: open The Twins, calculate minimax, queue, and use separate operator profile to record stall A. Show the changed continuation, finish at home, submit, then publish as critic. Pin historical version 2, compare it with live state, export journal and certificate. In Score editor move the first cue to beat 1 and request a minimum concession; explain the caretaker experiment and the operator receipt. Run the independent verifier and replay commands.')
p('AI assisted with analysis, source changes, test design and documentation. Student must personally review and explain changes, reproduce the evidence, establish real repository/PR and release references, and perform the examination-required individual modification. See evidence/engineering.md, requirements.md, master-prompt.md, operations.md, WINDOWS-COMMANDS.md and README.md.')
def footer(canvas,doc):
    canvas.setStrokeColor(colors.HexColor('#dbe5d9'));canvas.line(18*mm,15*mm,192*mm,15*mm)
    canvas.setFillColor(colors.HexColor('#5d7264'));canvas.setFont('Helvetica',8);canvas.drawString(18*mm,10*mm,'PARALLAX  /  Examination evidence');canvas.drawRightString(192*mm,10*mm,str(doc.page))
SimpleDocTemplate(str(pdf),pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=15*mm,bottomMargin=19*mm).build(story,onFirstPage=footer,onLaterPages=footer)
print(pdf)
