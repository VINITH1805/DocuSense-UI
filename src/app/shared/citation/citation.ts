import { Component, input } from "@angular/core";
import { MatIconModule } from "@angular/material/icon";
import { AnswerSource, pageLabel } from "../../core/archive.models";

@Component({
  selector: "ds-citation",
  imports: [MatIconModule],
  templateUrl: "./citation.html",
  styleUrl: "./citation.scss",
})
export class Citation {
  readonly source = input.required<AnswerSource>();
  readonly pageLabel = pageLabel;
}
