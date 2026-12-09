cd "$(dirname "$0")/../.."
last=$(ls page/tex | grep -E '^[0-9]+\.md$' | sed 's/\.md$//' | sort -n | tail -1)
first=$(ls page/tex | grep -E '^[0-9]+\.md$' | sed 's/\.md$//' | sort -n | head -1)
for n in $(seq ${1:-$first} ${2:-$last}); do
  if [ ! -f $n.md ]; then echo "$n MISSING"; continue; fi
  a=$(grep -c '' page/tex/$n.md); b=$(grep -c '' $n.md)
  h=$(diff <(grep '^# ' page/tex/$n.md | grep -v '\$') <(grep '^# ' $n.md | grep -v -F -f <(grep '^# ' page/tex/$n.md | grep '\$' | sed 's/\$//g') ) >/dev/null && echo same || echo HEAD-DIFF)
  bad=$(grep -c '[$\\]\|\*\*\|@@TODO' $n.md)
  hdr=$(diff <(grep -n '^title:\|^part:\|^> \|^>!\|^!! \|^!\[\|^:::' page/tex/$n.md | cut -d: -f1) <(grep -n '^title:\|^part:\|^> \|^>!\|^!! \|^!\[\|^:::' $n.md | cut -d: -f1) >/dev/null && echo ok || echo STRUCT-DIFF)
  kinds=$(diff <(grep '^:::' page/tex/$n.md | cut -d' ' -f1-2) <(grep '^:::' $n.md | cut -d' ' -f1-2) >/dev/null && echo ok || echo BOX-DIFF)
  links=$(diff <(grep -o '\[\[[^]]*\]\]' page/tex/$n.md) <(grep -o '\[\[[^]]*\]\]' $n.md) >/dev/null && echo ok || echo LINK-DIFF)
  blank=$(diff <(grep -n '^$' page/tex/$n.md | cut -d: -f1) <(grep -n '^$' $n.md | cut -d: -f1) >/dev/null && echo ok || echo BLANK-DIFF)
  echo "$n lines $a/$b headings $h bad $bad struct $hdr boxes $kinds links $links blanks $blank"
done
